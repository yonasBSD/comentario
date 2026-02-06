package handlers

import (
	"errors"

	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/swag/conv"
	"github.com/google/uuid"
	"gitlab.com/comentario/comentario/extend/intf"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_embed"
	"gitlab.com/comentario/comentario/internal/config"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/persistence"
	"gitlab.com/comentario/comentario/internal/svc"
	"gitlab.com/comentario/comentario/internal/util"
)

func EmbedAuthLogin(params api_embed.EmbedAuthLoginParams) middleware.Responder {
	// Find the domain the user is signing in on
	domain, errm := domainGet(params.Body.DomainID)
	if errm != nil {
		return errm
	}

	// Log the user in
	var user *data.User
	var us *data.UserSession
	var attr intf.AttrValues
	var du *data.DomainUser
	if errm := svc.Services.WithTxEx(func(tx *persistence.DatabaseTx) *exmodels.Error {
		var e *exmodels.Error
		if user, us, e = loginLocalUser(
			tx,
			data.EmailPtrToString(params.Body.Email),
			conv.Value(params.Body.Password),
			domain.Host,
			params.HTTPRequest,
		); e != nil {
			return e
		}

		// Fetch the user's attributes
		var err error
		if attr, err = svc.Services.UserAttrService(tx).GetAll(&user.ID); err != nil {
			return newError(err)
		}

		// Find the domain user, creating one if necessary
		if _, du, err = svc.Services.DomainService(tx).FindDomainUserByID(&domain.ID, &user.ID, true); err != nil {
			return newError(err)
		}
		return nil
	}); errm != nil {
		return errm
	}

	// Update the user's avatar, if necessary, after the transaction is committed
	updateUserGravatar(user)

	// Succeeded
	return api_embed.NewEmbedAuthLoginOK().WithPayload(&api_embed.EmbedAuthLoginOKBody{
		SessionToken: us.EncodeIDs(),
		Principal:    user.ToPrincipal(attr, du),
	})
}

func EmbedAuthLoginTokenNew(params api_embed.EmbedAuthLoginTokenNewParams) middleware.Responder {
	var userID *uuid.UUID

	// Try to authenticate the user
	if u, _, err := svc.Services.AuthService(nil).GetUserSessionBySessionHeader(params.HTTPRequest); errors.Is(err, svc.ErrSessionHeaderMissing) {
		// No auth header: an anonymous token is requested
	} else if err != nil {
		// Any error other than "auth header missing"
		return exmodels.ErrorUnauthenticated
	} else {
		// Successfully authenticated
		userID = &u.ID
	}

	// Create a new login token
	t, err := authCreateLoginToken(userID)
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_embed.NewEmbedAuthLoginTokenNewOK().WithPayload(&api_embed.EmbedAuthLoginTokenNewOKBody{Token: t.Value})
}

func EmbedAuthLoginTokenRedeem(params api_embed.EmbedAuthLoginTokenRedeemParams, user *data.User) middleware.Responder {
	// Find the domain the user is signing in on
	domain, errm := domainGet(params.Body.DomainID)
	if errm != nil {
		return errm
	}

	// Verify the user can log in and create a new session
	var us *data.UserSession
	var attr intf.AttrValues
	var du *data.DomainUser
	if errm := svc.Services.WithTxEx(func(tx *persistence.DatabaseTx) *exmodels.Error {
		var e *exmodels.Error
		if us, e = loginUser(tx, user, domain.Host, params.HTTPRequest); e != nil {
			return e
		}

		// Fetch the user's attributes
		var err error
		attr, err = svc.Services.UserAttrService(tx).GetAll(&user.ID)
		if err != nil {
			return newError(err)
		}

		// Find the domain user, creating one if necessary
		if _, du, err = svc.Services.DomainService(tx).FindDomainUserByID(&domain.ID, &user.ID, true); err != nil {
			return newError(err)
		}
		return nil
	}); errm != nil {
		return errm
	}

	// Update the user's avatar, if necessary, after the transaction is committed
	updateUserGravatar(user)

	// Succeeded
	return api_embed.NewEmbedAuthLoginOK().WithPayload(&api_embed.EmbedAuthLoginOKBody{
		SessionToken: us.EncodeIDs(),
		Principal:    user.ToPrincipal(attr, du),
	})
}

func EmbedAuthLogout(params api_embed.EmbedAuthLogoutParams, _ *data.User) middleware.Responder {
	err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
		// Extract session from the session header
		_, sessionID, err := svc.Services.AuthService(tx).ExtractUserSessionIDs(params.HTTPRequest.Header.Get(util.HeaderUserSession))
		if err != nil {
			return err
		}

		// Delete the session token
		return svc.Services.UserService(tx).DeleteUserSession(sessionID)
	})
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_embed.NewEmbedAuthLogoutNoContent()
}

func EmbedAuthSignup(params api_embed.EmbedAuthSignupParams) middleware.Responder {
	// Extract domain ID
	domainID, errm := parseUUID(params.Body.DomainID)
	if errm != nil {
		return errm
	}

	// Verify new users are allowed
	if errm := Verifier.LocalSignupEnabled(domainID); errm != nil {
		return errm
	}

	// Verify no such email is registered yet
	email := data.EmailPtrToString(params.Body.Email)
	if errm := Verifier.UserCanSignupWithEmail(email); errm != nil {
		return errm
	}

	// Create a new user
	user := data.NewUser(email, data.TrimmedString(params.Body.Name)).
		WithLangFromReq(params.HTTPRequest).
		WithPassword(data.PasswordPtrToString(params.Body.Password)).
		WithSignup(params.HTTPRequest, data.URIPtrToString(params.Body.URL), !config.ServerConfig.Logging.FullIPs).
		WithWebsiteURL(string(params.Body.WebsiteURL))

	// If no operational mailer is configured, or confirmation is switched off in the config, mark the user confirmed
	// right away
	if !util.TheMailer.Operational() ||
		!svc.Services.DynConfigService().GetBool(data.ConfigKeyAuthSignupConfirmCommenter) {
		user.WithConfirmed(true)
	}

	// Sign-up the new user
	if errm := svc.Services.WithTxEx(func(tx *persistence.DatabaseTx) *exmodels.Error { return signupUser(tx, user) }); errm != nil {
		return errm
	}

	// Update the user's avatar, if necessary, after the transaction is committed
	updateUserGravatar(user)

	// Succeeded
	return api_embed.NewEmbedAuthSignupOK().WithPayload(&api_embed.EmbedAuthSignupOKBody{IsConfirmed: user.Confirmed})
}

func EmbedAuthCurUserGet(params api_embed.EmbedAuthCurUserGetParams) middleware.Responder {
	// Fetch the session header value
	if s := params.HTTPRequest.Header.Get(util.HeaderUserSession); s != "" {
		// Try to fetch the user
		if user, userSession, err := svc.Services.AuthService(nil).FetchUserBySessionHeader(s); err == nil {
			// User is authenticated. Try to find the corresponding domain user by the host stored in the session
			if _, domainUser, err := svc.Services.DomainService(nil).FindDomainUserByHost(userSession.Host, &user.ID, true); err == nil {
				// Fetch the user's attributes
				if attr, err := svc.Services.UserAttrService(nil).GetAll(&user.ID); err != nil {
					return newError(err)
				} else {
					// Succeeded: user is authenticated
					return api_embed.NewEmbedAuthCurUserGetOK().WithPayload(user.ToPrincipal(attr, domainUser))
				}
			}
		}
	}

	// Not logged in, bad header value, the user doesn't exist, or domain was deleted
	return api_embed.NewEmbedAuthCurUserGetNoContent()
}

func EmbedAuthCurUserUpdate(params api_embed.EmbedAuthCurUserUpdateParams, user *data.User) middleware.Responder {
	// Parse page ID
	pageID, errm := parseUUIDPtr(params.Body.PageID)
	if errm != nil {
		return errm
	} else if pageID == nil {
		// There's no page ID
		return exmodels.ErrorInvalidPropertyValue.WithDetails("pageId")
	}

	if errm := svc.Services.WithTxEx(func(tx *persistence.DatabaseTx) *exmodels.Error {
		pageSvc := svc.Services.PageService(tx)

		// Fetch the page
		p, err := pageSvc.FindByID(pageID)
		if err != nil {
			return newError(err)
		}

		// Fetch the domain user
		domainSvc := svc.Services.DomainService(tx)
		_, du, err := domainSvc.FindDomainUserByID(&p.DomainID, &user.ID, true)
		if err != nil {
			return newError(err)
		}

		// A custom name is only allowed for moderators and only if enabled
		custName := params.Body.CustomName
		if custName != "" && (!user.IsSuperuser && !du.CanModerate() || !svc.Services.DomainConfigService(nil).GetBool(&p.DomainID, data.DomainConfigKeyCommentCustomNameModerator)) {
			return exmodels.ErrorInvalidPropertyValue.WithDetails("customName")
		}

		// Update the user's domain-wide settings (if they changed)
		if du.NotifyReplies != params.Body.NotifyReplies ||
			du.NotifyModerator != params.Body.NotifyModerator ||
			du.NotifyCommentStatus != params.Body.NotifyCommentStatus ||
			du.CustomName != custName {
			if err := domainSvc.UserModify(du.
				WithNotifyReplies(params.Body.NotifyReplies).
				WithNotifyModerator(params.Body.NotifyModerator).
				WithNotifyCommentStatus(params.Body.NotifyCommentStatus).
				WithCustomName(custName),
			); err != nil {
				return newError(err)
			}
		}

		// Update the user's setting for the domain page
		if err := pageSvc.UpdateUserSettings(&p.ID, &user.ID, params.Body.NotifyNewCommentsOnPage); err != nil {
			return newError(err)
		}
		return nil
	}); errm != nil {
		return errm
	}

	// Succeeded
	return api_embed.NewEmbedAuthCurUserUpdateNoContent()
}
