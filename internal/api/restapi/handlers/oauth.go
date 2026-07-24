package handlers

import (
	"crypto/hmac"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/swag/conv"
	"github.com/google/uuid"
	"github.com/markbates/goth"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/models"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_general"
	"gitlab.com/comentario/comentario/internal/config"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/persistence"
	"gitlab.com/comentario/comentario/internal/svc"
	"gitlab.com/comentario/comentario/internal/util"
)

type ssoPayload struct {
	Token string `json:"token"`
	Email string `json:"email"`
	Name  string `json:"name"`
	Photo string `json:"photo"`
	Link  string `json:"link"`
	Role  string `json:"role"`
}

func AuthOauthCallback(params api_general.AuthOauthCallbackParams) middleware.Responder {
	return authOauthCallback(params.HTTPRequest, params.HTTPRequest.URL.Query(), params.Provider)
}

// AuthOauthCallbackPost handles callbacks from providers using the form_post response mode (e.g. Apple)
func AuthOauthCallbackPost(params api_general.AuthOauthCallbackPostParams) middleware.Responder {
	if err := params.HTTPRequest.ParseForm(); err != nil {
		return oauthFailure(false, "failed to parse form data", err)
	}
	return authOauthCallback(params.HTTPRequest, params.HTTPRequest.PostForm, params.Provider)
}

// authOauthCallback handles a federated authentication callback, delivered as either a GET or a POST request
func authOauthCallback(req *http.Request, reqParams url.Values, providerID string) middleware.Responder {
	// SSO authentication is a special case
	var provider goth.Provider
	var idpID string
	if providerID != "sso" {
		idpID = providerID

		// It's a goth provider: find it
		var errm *exmodels.Error
		if provider, errm = Verifier.FederatedIdProvider(models.FederatedIdpID(idpID)); errm != nil {
			return errm
		}
	}
	sso := provider == nil

	// Obtain the auth session ID from the cookie
	var authSession *data.AuthSession
	if cookie, err := req.Cookie(util.CookieNameAuthSession); err != nil {
		return oauthFailure(false, "auth session cookie missing", err)

		// Parse the session ID
	} else if authSessID, err := uuid.Parse(cookie.Value); err != nil {
		return oauthFailure(false, "invalid auth session ID", err)

		// Find and delete the session
	} else if authSession, err = svc.Services.AuthSessionService(nil).TakeByID(&authSessID); errors.Is(err, svc.ErrNotFound) {
		return oauthFailure(false, "auth session not found", fmt.Errorf("no auth session found with ID=%v: %w", authSessID, err))

	} else if err != nil {
		// Any other DB-related error
		return oauthFailureInternal(false, err)
	}

	// Obtain the token
	token, err := svc.Services.TokenService(nil).FindByValue(authSession.TokenValue, false)
	if err != nil {
		return oauthFailureInternal(false, err)

		// Make sure the token is still anonymous
	} else if !token.IsAnonymous() {
		return oauthFailure(false, exmodels.ErrorBadToken.Message, fmt.Errorf("token isn't anonymous but belongs to user %v", &token.Owner))
	}

	// If it's a commenter login/signup, find the domain the user is authenticating on
	var domain *data.Domain
	if authSession.Host != "" {
		domain, err = svc.Services.DomainService(nil).FindByHost(authSession.Host)
		if err != nil {
			return oauthFailureInternal(false, err)
		}

	} else if sso {
		// Host is mandatory for SSO
		return oauthFailure(false, "host is missing in request", nil)
	}

	var fedUser goth.User
	var userWebsiteURL string
	var userRole models.DomainUserRole

	// SSO auth
	nonIntSSO := false
	if sso {
		// Validate domain SSO config
		if errm := Verifier.DomainSSOConfig(domain); errm != nil {
			return errm
		}

		nonIntSSO = domain.SSONonInteractive

		// Verify the payload
		payload := ssoPayload{}
		var payloadBytes []byte
		if s := reqParams.Get("payload"); s == "" {
			return oauthFailure(nonIntSSO, "payload is missing", nil)
		} else if payloadBytes, err = hex.DecodeString(s); err != nil {
			return oauthFailure(nonIntSSO, "payload: invalid hex encoding", err)
		} else if err = json.Unmarshal(payloadBytes, &payload); err != nil {
			return oauthFailureInternal(nonIntSSO, fmt.Errorf("payload: failed to unmarshal: %w", err))
		} else if payload.Token != token.Value {
			return oauthFailure(nonIntSSO, "payload: invalid token", nil)
		}

		// Verify the HMAC signature
		if s := reqParams.Get("hmac"); s == "" {
			return oauthFailure(nonIntSSO, "hmac is missing", nil)
		} else if signature, err := hex.DecodeString(s); err != nil {
			return oauthFailure(nonIntSSO, "hmac: invalid hex encoding", err)
		} else if secBytes, err := domain.SSOSecretBytes(); err != nil {
			return oauthFailure(nonIntSSO, "domain SSO secret: invalid hex encoding", err)
		} else if secBytes == nil {
			return oauthFailure(nonIntSSO, "domain SSO secret not set", nil)
		} else if !hmac.Equal(signature, util.HMACSign(payloadBytes, secBytes)) {
			return oauthFailure(nonIntSSO, "hmac: signature verification failed", nil)
		}

		// Prepare a federated user, using email as the ID (until #100 is implemented)
		fedUser = goth.User{
			Email:  payload.Email,
			Name:   payload.Name,
			UserID: payload.Email,
		}

		// If a valid avatar link is provided, store it as the user's avatar URL
		if util.IsValidURL(payload.Photo, true) {
			fedUser.AvatarURL = payload.Photo
		}

		// If a valid profile link is provided, store it as the user's website URL
		if util.IsValidURL(payload.Link, true) {
			userWebsiteURL = payload.Link
		}

		// Take over the user role, if any
		userRole = models.DomainUserRole(payload.Role)

		// Non-SSO auth
	} else {
		// Recover the original provider session
		sess, err := provider.UnmarshalSession(authSession.Data)
		if err != nil {
			return oauthFailureInternal(false, fmt.Errorf("failed to unmarshal auth session: %w", err))
		}

		// Validate the session state
		if msg, err := validateAuthSessionState(sess, reqParams); err != nil {
			return oauthFailure(false, msg, err)
		}

		// Obtain the OAuth tokens
		_, err = sess.Authorize(provider, reqParams)
		if err != nil {
			return oauthFailure(false, "auth session unauthorised", err)
		}

		// Fetch the federated user
		fedUser, err = provider.FetchUser(sess)
		if err != nil {
			return oauthFailure(false, "fetching user failed", err)
		}

		// Apple provides no user profile endpoint, but passes the user's name in the "user" form parameter, and only
		// upon the very first authorisation
		if fedUser.Name == "" {
			if s := reqParams.Get("user"); s != "" {
				var u struct {
					Name struct {
						FirstName string `json:"firstName"`
						LastName  string `json:"lastName"`
					} `json:"name"`
				}
				if json.Unmarshal([]byte(s), &u) == nil {
					fedUser.Name = strings.TrimSpace(u.Name.FirstName + " " + u.Name.LastName)
				}
			}
		}
	}

	// Validate the federated user
	// -- UserID
	if fedUser.UserID == "" {
		return oauthFailure(nonIntSSO, "user ID missing", nil)
	}
	// -- Email
	if fedUser.Email == "" {
		return oauthFailure(nonIntSSO, "user email missing", nil)
	}
	// -- Name. Fall back to NickName should the Name prove empty
	fedUserName := fedUser.Name
	if fedUserName == "" {
		fedUserName = fedUser.NickName
	}

	// Try to find an existing user by their federated ID
	user, err := svc.Services.UserService(nil).FindUserByFederatedID(idpID, fedUser.UserID)
	if errors.Is(err, svc.ErrNotFound) {
		// If the ID wasn't found, also try to look the user up by email, because historically federated/SSO users were
		// created without an ID; the same also applies to imported users
		if user, err = svc.Services.UserService(nil).FindUserByEmail(fedUser.Email); errors.Is(err, svc.ErrNotFound) {
			// No such user
			user = nil
			err = nil
		}
	}

	// Any DB error other than "not found"
	if err != nil {
		return oauthFailureInternal(nonIntSSO, err)
	}

	// If the provider didn't return a name (Apple only provides it upon the very first authorisation), fall back to
	// the name of the existing user, if any; it's only required for a signup
	if fedUserName == "" && user != nil {
		fedUserName = user.Name
	}
	if fedUserName == "" {
		// This can happen with Apple when the user's account was deleted, but the Apple ID grant still exists: guide
		// the user to reset it
		if idpID == "apple" {
			return oauthFailure(
				nonIntSSO,
				"user name missing: sign in to appleid.apple.com, remove this website under Sign in with Apple, then try again",
				nil)
		}
		return oauthFailure(nonIntSSO, "user name missing", nil)
	}

	// Wrap the stuff in a transaction
	var errMessage string
	err = svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {

		// If no such user, it's a signup
		if user == nil {
			var cfgItem *data.DynConfigItem
			if domain == nil {
				// Frontend signup
				cfgItem, err = svc.Services.DynConfigService().Get(data.ConfigKeyAuthSsoSignupEnabled)

			} else if sso {
				// SSO embed signup
				cfgItem, err = svc.Services.DomainConfigService(nil).Get(&domain.ID, data.DomainConfigKeySsoSignupEnabled)

			} else {
				// Federated embed signup
				cfgItem, err = svc.Services.DomainConfigService(nil).Get(&domain.ID, data.DomainConfigKeyFederatedSignupEnabled)
			}

			// Check for setting fetching error
			if err != nil {
				return err
			}

			// Check if the setting enables signup
			if !cfgItem.AsBool() {
				errMessage = exmodels.ErrorSignupsForbidden.Message
				return errors.New(errMessage)
			}

			// Make sure the email isn't in use yet
			if errm := Verifier.UserCanSignupWithEmail(fedUser.Email); errm != nil {
				errMessage = errm.String()
				return errors.New(errMessage)
			}

			// Check if the superuser claim is set
			superuser := false
			if fidp, ok := config.FederatedIdProviders[models.FederatedIdpID(idpID)]; ok {
				if fidp.SuperuserClaim != "" {
					if raw, ok := fedUser.RawData[fidp.SuperuserClaim]; ok {
						switch v := raw.(type) {
						case bool:
							if v {
								superuser = true
							}
						case string:
							if v == "true" || v == "1" {
								superuser = true
							}
						}
					}
				}
			}

			// Insert a new user
			user = data.NewUser(fedUser.Email, fedUserName).
				WithConfirmed(true). // Confirm the user right away as we trust the IdP
				WithSuperuser(superuser).
				WithLangFromReq(req).
				WithSignup(req, authSession.Host, !config.ServerConfig.Logging.FullIPs).
				WithFederated(fedUser.UserID, idpID).
				WithWebsiteURL(userWebsiteURL)
			if err := svc.Services.UserService(tx).Create(user); err != nil {
				return err
			}

			// User is found. If a local account exists
		} else if user.IsLocal() {
			errMessage = exmodels.ErrorLoginLocally.Message
			return errors.New(errMessage)

			// Existing account is a federated one. If user is authenticating via SSO, it must stay that way
		} else if user.FederatedSSO && !sso {
			errMessage = exmodels.ErrorLoginUsingSSO.Message
			return errors.New(errMessage)

			// Make sure the user isn't trying to use SSO while having a non-SSO account, or to change their IdP
		} else if !user.FederatedSSO && (sso || user.FederatedIdP.String != idpID) {
			errMessage = exmodels.ErrorLoginUsingIdP.WithDetails(user.FederatedIdP.String).String()
			return errors.New(errMessage)

			// If the federated ID is available, it must match the one coming from the provider; otherwise it means the
			// email belongs to a different user
		} else if user.FederatedID != "" && user.FederatedID != fedUser.UserID {
			errMessage = exmodels.ErrorEmailAlreadyExists.Message
			return fmt.Errorf("federated ID from IdP (%q) didn't match one user has (%q)", fedUser.UserID, user.FederatedID)

			// Verify they're allowed to log in
		} else if errm := svc.Services.AuthService(tx).UserCanAuthenticate(user, true); errm != nil {
			errMessage = errm.String()
			return errm.Error()
		}

		// If the user's email is changing, make sure no such email exists
		if user.Email != fedUser.Email {
			if _, err := svc.Services.UserService(tx).FindUserByEmail(fedUser.Email); !errors.Is(err, svc.ErrNotFound) {
				errMessage = exmodels.ErrorEmailAlreadyExists.Message
				return errors.New(errMessage)
			}
			user.WithEmail(fedUser.Email)
		}

		// Update user details
		user.
			WithName(fedUserName).
			WithFederated(fedUser.UserID, idpID).
			WithWebsiteURL(userWebsiteURL)
		if err := svc.Services.UserService(tx).Update(user); err != nil {
			return err
		}

		// Update the token by binding it to the authenticated user
		token.Owner = user.ID
		if err := svc.Services.TokenService(tx).Update(token); err != nil {
			return err
		}

		// If there's a domain, make sure a domain user exists for this user
		if domain != nil {
			_, du, err := svc.Services.DomainService(tx).FindDomainUserByID(&domain.ID, &user.ID, true)
			if err != nil {
				return err
			}

			// If a role was returned by the (SSO) provider and it's changing, update the domain user
			if userRole != "" && userRole != du.Role() {
				if err := svc.Services.DomainService(tx).UserModify(du.WithRole(userRole)); err != nil {
					return err
				}
			}
		}
		return nil
	})

	// If there's an error returned
	if err != nil {
		// If there's no message provided, it's an "internal" error
		if errMessage == "" {
			return oauthFailureInternal(nonIntSSO, err)
		}
		return oauthFailure(nonIntSSO, errMessage, err)
	}

	// Auth successful. Once the transaction is committed, handle the user's avatar: if there's an avatar URL and the
	// avatar isn't customised, fetch and update it
	if fedUser.AvatarURL != "" {
		// Give the process a while to complete, and proceed if it times out
		util.GoTimeout(
			util.AvatarFetchTimeout,
			func() {
				_ = svc.Services.AvatarService(nil).DownloadAndUpdateByUserID(&user.ID, fedUser.AvatarURL, false)
			})

	} else {
		// Otherwise, try to fetch an image from Gravatar, if enabled
		updateUserGravatar(user)
	}

	// If it's non-interactive SSO
	var resp middleware.Responder
	if nonIntSSO {
		// Send a success message to the parent window
		resp = postNonInteractiveLoginResponse("")
	} else {
		// Interactive auth: close the login popup
		resp = closeParentWindowResponse()
	}

	// Succeeded: post the response, removing the auth session cookie
	return NewCookieResponder(resp).WithoutCookie(util.CookieNameAuthSession, "/")
}

// AuthOauthInit initiates a federated authentication process
func AuthOauthInit(params api_general.AuthOauthInitParams) middleware.Responder {
	// Fetch the domain if its ID is provided via a query parameter
	var domain *data.Domain
	var host string
	if dID := conv.Value(params.Domain); dID != "" {
		var errm *exmodels.Error
		domain, errm = domainGet(dID)
		if errm != nil {
			return oauthFailureInternal(false, errm.Error())
		}
		host = domain.Host
	}

	// SSO authentication is a special case, It requires a domain in order to derive its SSO configuration
	var provider goth.Provider
	if params.Provider == "sso" {
		if domain == nil {
			return oauthFailure(false, exmodels.ErrorInvalidPropertyValue.WithDetails("domain").String(), nil)
		}

	} else {
		// Otherwise it's a goth provider: find it
		var errm *exmodels.Error
		if provider, errm = Verifier.FederatedIdProvider(models.FederatedIdpID(params.Provider)); errm != nil {
			return errm
		}
	}

	// Try to find the passed anonymous token
	token, err := svc.Services.TokenService(nil).FindByValue(params.Token, false)
	if errors.Is(err, svc.ErrNotFound) {
		// Token not found
		return oauthFailure(false, exmodels.ErrorBadToken.Message, nil)
	} else if err != nil {
		// Any other database error
		return oauthFailureInternal(false, err)
		// Make sure the token is anonymous
	} else if !token.IsAnonymous() {
		return oauthFailure(false, exmodels.ErrorBadToken.Message, fmt.Errorf("token isn't anonymous but belongs to user %v", &token.Owner))
	}

	// SSO auth
	var authURL, sessionData string
	nonIntSSO := false
	if provider == nil {
		// Validate domain SSO config
		if errm := Verifier.DomainSSOConfig(domain); errm != nil {
			return errm
		}

		//goland:noinspection GoMaybeNil
		nonIntSSO = domain.SSONonInteractive

		// Parse the SSO URL
		ssoURL, err := util.ParseAbsoluteURL(domain.SSOURL, true, false)
		if err != nil {
			return oauthFailure(nonIntSSO, "failed to parse SSO URL", err)
		}

		// Add the token and its HMAC signature to the SSO URL
		q := ssoURL.Query()
		q.Set("token", token.Value)
		if tokenBytes, err := token.ValueBytes(); err != nil {
			return oauthFailure(false, "failed to parse token value", err)
		} else if secBytes, err := domain.SSOSecretBytes(); err != nil {
			return oauthFailure(false, "failed to parse domain SSO secret", err)
		} else if secBytes == nil {
			return oauthFailure(false, "domain SSO secret not set", nil)
		} else {
			q.Set("hmac", hex.EncodeToString(util.HMACSign(tokenBytes, secBytes)))
		}
		ssoURL.RawQuery = q.Encode()
		authURL = ssoURL.String()

		// Non-SSO auth
	} else {
		// Generate a random base64-encoded nonce to use as the state on the auth URL
		var state string
		if b, err := util.RandomBytes(64); err != nil {
			return oauthFailureInternal(false, fmt.Errorf("AuthOauthInit/RandomBytes: %w", err))
		} else {
			state = base64.URLEncoding.EncodeToString(b)
		}

		// Initiate an authentication session
		sess, err := provider.BeginAuth(state)
		if err != nil {
			return oauthFailureInternal(false, fmt.Errorf("AuthOauthInit/provider.BeginAuth: %w", err))
		}

		// Fetch the URL for authenticating with the provider
		if authURL, err = sess.GetAuthURL(); err != nil {
			return oauthFailureInternal(false, fmt.Errorf("AuthOauthInit/sess.GetAuthURL: %w", err))
		}

		// Serialise the session for persisting
		sessionData = sess.Marshal()
	}

	// Store the session in the cookie/DB
	authSession, err := svc.Services.AuthSessionService(nil).Create(sessionData, host, token.Value)
	if err != nil {
		return oauthFailureInternal(nonIntSSO, fmt.Errorf("AuthOauthInit: failed to create auth session: %w", err))
	}

	// Succeeded: redirect the user to the federated identity provider, setting the state cookie
	return NewCookieResponder(api_general.NewAuthOauthInitTemporaryRedirect().WithLocation(authURL)).
		WithCookie(
			util.CookieNameAuthSession,
			authSession.ID.String(),
			"/",
			util.AuthSessionDuration,
			true,
			// Allow sending it cross-origin, but only via HTTPS as only a secure cookie can use SameSite=None
			util.If(config.ServerConfig.UseHTTPS(), http.SameSiteNoneMode, http.SameSiteLaxMode))
}

// oauthFailure returns either a generic "Unauthorized" responder (in case of interactive authentication), with the
// given message in the details, or a postMessage responder (for non-interactive auth), and logs the passed error.
// The reason it's handled this way is that logging may expose actual (confidential) error details, whereas the response
// is kept generic. If err == nil, a new error is constructed using the message; this use case assumes there are no
// additional details available to be logged.
// Also, wipes out any auth session cookie
func oauthFailure(nonInteractive bool, message string, err error) middleware.Responder {
	if err == nil {
		err = errors.New(message)
	}
	logger.Warningf("%s OAuth failed: %s: %v", util.If(nonInteractive, "Non-interactive", "Interactive"), message, err)
	var resp middleware.Responder
	if nonInteractive {
		resp = postNonInteractiveLoginResponse(message)
	} else {
		resp = api_general.NewAuthOauthInitUnauthorized().
			WithPayload(fmt.Sprintf(
				`<html lang="en">
				<head>
					<title>401 Unauthorized</title>
				</head>
				<body>
					<h1>Unauthorized</h1>
					<p>Federated authentication failed with the error: <strong>%s</strong></p>
				</body>
				</html>`,
				message))
	}

	// Respond wiping the auth session cookie
	return NewCookieResponder(resp).WithoutCookie(util.CookieNameAuthSession, "/")
}

// oauthFailureInternal calls oauthFailure for an internal error
func oauthFailureInternal(nonInteractive bool, err error) middleware.Responder {
	return oauthFailure(nonInteractive, "internal error", err)
}

// validateAuthSessionState verifies the session token initially submitted, if any, is matching the one returned with
// the given callback request parameters
func validateAuthSessionState(sess goth.Session, reqParams url.Values) (string, error) {
	// Fetch the original session's URL
	rawAuthURL, err := sess.GetAuthURL()
	if err != nil {
		return "failed to get auth URL from session", err
	}

	// Parse it
	authURL, err := url.Parse(rawAuthURL)
	if err != nil {
		return "failed to parse auth URL", err
	}

	// If there was a state initially, the value returned with the request must be the same
	if originalState := authURL.Query().Get("state"); originalState != "" {
		if reqState := reqParams.Get("state"); reqState != originalState {
			return "auth session state mismatch", fmt.Errorf("want %q, got %q", originalState, reqState)
		}
	}
	return "", nil
}
