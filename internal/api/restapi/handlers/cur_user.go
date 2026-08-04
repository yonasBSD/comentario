package handlers

import (
	"crypto/hmac"
	"encoding/hex"
	"strings"

	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/swag/conv"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_general"
	"gitlab.com/comentario/comentario/internal/config"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/svc"
	"gitlab.com/comentario/comentario/internal/util"
)

func CurUserEmailUpdateConfirm(params api_general.CurUserEmailUpdateConfirmParams, user *data.User) middleware.Responder {
	// Verify email change is (still) possible
	newEmail := data.EmailToString(params.Email)
	if errm := Verifier.UserCanChangeEmailTo(user, newEmail); errm != nil {
		return errm
	}

	// Parse the HMAC
	sig, err := hex.DecodeString(params.Hmac)
	if err != nil {
		return exmodels.ErrorInvalidPropertyValue.WithDetails("hmac")
	}

	// Verify the signature
	if !hmac.Equal(sig, signUserEmailUpdate(user, newEmail)) {
		return exmodels.ErrorInvalidPropertyValue.WithDetails("HMAC signature doesn't check out")
	}

	// Update the user, if the email is changing
	if newEmail != user.Email {
		if err := svc.Services.UserService(nil).Update(user.WithEmail(newEmail)); err != nil {
			return newError(err)
		}
	}

	// Succeeded, redirect the user to the profile
	return api_general.NewCurUserEmailUpdateConfirmTemporaryRedirect().
		WithLocation(svc.Services.I18nService().FrontendURL(user.LangID, "manage/account/profile", nil))
}

func CurUserEmailUpdateRequest(params api_general.CurUserEmailUpdateRequestParams, user *data.User) middleware.Responder {
	// Verify the provided password
	if errm := Verifier.UserCurrentPassword(user, conv.Value(params.Body.Password)); errm != nil {
		return errm
	}

	// Verify email change is possible
	newEmail := data.EmailPtrToString(params.Body.Email)
	if errm := Verifier.UserCanChangeEmailTo(user, newEmail); errm != nil {
		return errm
	}

	// Check the email is changing
	confirmation := false
	if newEmail != user.Email {
		// Verify email change is enabled
		if !svc.Services.DynConfigService().GetBool(data.ConfigKeyAuthEmailUpdateEnabled) {
			return exmodels.ErrorEmailUpdateForbidden
		}

		// If there's no configured mailer, update the email right away
		if !util.TheMailer.Operational() {
			if err := svc.Services.UserService(nil).Update(user.WithEmail(newEmail)); err != nil {
				return newError(err)
			}

		} else {
			// Send out an email update confirmation email otherwise
			confirmation = true
			if errm := sendEmailUpdateConfirmation(user, newEmail); errm != nil {
				return errm
			}
		}
	}

	// Succeeded
	return api_general.NewCurUserEmailUpdateRequestOK().
		WithPayload(&api_general.CurUserEmailUpdateRequestOKBody{ConfirmationExpected: confirmation})
}

func CurUserGet(params api_general.CurUserGetParams) middleware.Responder {
	// Try to authenticate the user
	user, err := svc.Services.AuthService(nil).GetUserBySessionCookie(params.HTTPRequest)
	if err != nil {
		// Authentication failed for whatever reason
		return api_general.NewCurUserGetNoContent()
	}

	// Fetch the user's attributes
	attr, err := svc.Services.UserAttrService(nil).GetAll(&user.ID)
	if err != nil {
		return newError(err)
	}

	// Succeeded: owner's logged in
	//goland:noinspection GoMaybeNil
	return api_general.NewCurUserGetOK().WithPayload(user.ToPrincipal(attr, nil))
}

func CurUserSetAvatar(params api_general.CurUserSetAvatarParams, user *data.User) middleware.Responder {
	if params.Data != nil {
		defer util.LogError(params.Data.Close, "CurUserSetAvatar, params.Data.Close()")
	}

	// Update the user's avatar, marking it as customised. No transaction required as it's an atomic update
	if err := svc.Services.AvatarService(nil).SetFromReader(&user.ID, params.Data, true); err != nil {
		return newError(err)
	}

	// Succeeded: owner's logged in
	return api_general.NewCurUserSetAvatarNoContent()
}

func CurUserSetAvatarFromGravatar(_ api_general.CurUserSetAvatarFromGravatarParams, user *data.User) middleware.Responder {
	// Download and update the user's avatar, marking it as customised. No transaction required as it's an atomic update
	if err := svc.Services.AvatarService(nil).SetFromGravatar(&user.ID, user.Email, true); err != nil {
		return newError(err)
	}

	// Succeeded: owner's logged in
	return api_general.NewCurUserSetAvatarFromGravatarNoContent()
}

func CurUserUpdate(params api_general.CurUserUpdateParams, user *data.User) middleware.Responder {
	// If it's a local user
	if user.IsLocal() {
		// If the password is getting changed, verify the current password
		if params.Body.NewPassword != "" {
			if errm := Verifier.UserCurrentPassword(user, params.Body.CurPassword); errm != nil {
				return errm
			}
			user.WithPassword(string(params.Body.NewPassword))
		}

		// Update properties relevant to a local user
		user.
			WithName(strings.TrimSpace(params.Body.Name)).
			WithWebsiteURL(string(params.Body.WebsiteURL))

		// Federated user: verify no immutable property is given
	} else if params.Body.Name != "" {
		return exmodels.ErrorImmutableProperty.WithDetails("name")
	} else if params.Body.WebsiteURL != "" {
		return exmodels.ErrorImmutableProperty.WithDetails("websiteUrl")
	} else if params.Body.NewPassword != "" {
		return exmodels.ErrorImmutableProperty.WithDetails("newPassword")
	}

	// Update the user
	user.WithLangID(conv.Value(params.Body.LangID))
	if err := svc.Services.UserService(nil).Update(user); err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewCurUserUpdateNoContent()
}

// signUserEmailUpdate signs the given user's email update using HMAC with SHA256
func signUserEmailUpdate(u *data.User, newEmail string) []byte {
	// Sign the new email with the client secret combined with the server's signing key
	return util.HMACSign([]byte(newEmail), append(u.SecretToken[:], config.SecretsConfig.SigningKey()...))
}
