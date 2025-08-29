package handlers

import (
	"bytes"
	"io"
	"strings"

	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/strfmt"
	"github.com/go-openapi/swag"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_general"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/persistence"
	"gitlab.com/comentario/comentario/internal/svc"
)

func UserAvatarGet(params api_general.UserAvatarGetParams) middleware.Responder {
	// Parse the UUID
	if id, errm := parseUUID(params.UUID); errm != nil {
		return errm

		// Find the user avatar by their ID. No transaction required as it's an atomic operation
	} else if ua, err := svc.Services.AvatarService(nil).GetByUserID(id); err != nil {
		return newError(err)

	} else if ua == nil {
		// No avatar
		return api_general.NewUserAvatarGetNoContent()

	} else {
		// Avatar is present. Fetch the desired size
		avatar := ua.Get(data.UserAvatarSizeFromStr(swag.StringValue(params.Size)))
		return api_general.NewUserAvatarGetOK().WithPayload(io.NopCloser(bytes.NewReader(avatar)))
	}
}

func UserBan(params api_general.UserBanParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Fetch the user
	u, errm := userGet(params.UUID)
	if errm != nil {
		return errm
	}

	// Verify the user being banned is not a system account
	if errm := Verifier.UserIsNotSystem(u); errm != nil {
		return errm

		// Make sure the user isn't banning themselves
	} else if errm := Verifier.IsAnotherUser(&user.ID, &u.ID); errm != nil {
		return errm
	}

	// Update the user if necessary
	ban := swag.BoolValue(params.Body.Ban)
	var cntDel int64
	if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
		if u.Banned != ban {
			if err := svc.Services.UserService(tx).UpdateBanned(&user.ID, u, ban); err != nil {
				return err
			}
		}

		// When banning the user, all user's comments can also be deleted or purged
		if ban && params.Body.DeleteComments {
			var err error
			if params.Body.PurgeComments {
				if cntDel, err = svc.Services.CommentService(tx).DeleteByUser(&u.ID); err != nil {
					return err
				}
			} else if cntDel, err = svc.Services.CommentService(tx).MarkDeletedByUser(&user.ID, &u.ID); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewUserBanOK().WithPayload(&api_general.UserBanOKBody{CountDeletedComments: cntDel})
}

func UserDelete(params api_general.UserDeleteParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Fetch the user
	u, errm := userGet(params.UUID)
	if errm != nil {
		return errm
	}

	// Verify the user being deleted is not a system account
	if errm := Verifier.UserIsNotSystem(u); errm != nil {
		return errm
	}

	// Make sure the user isn't deleting themselves
	if errm := Verifier.IsAnotherUser(&user.ID, &u.ID); errm != nil {
		return errm
	}

	// Delete the user, optionally deleting their comments
	var cntDel int64
	if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
		var err error
		cntDel, err = svc.Services.UserService(tx).DeleteUserByID(u, params.Body.DeleteComments, params.Body.PurgeComments)
		return err
	}); err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewUserDeleteOK().WithPayload(&api_general.UserDeleteOKBody{CountDeletedComments: cntDel})
}

func UserGet(params api_general.UserGetParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Fetch the user
	u, errm := userGet(params.UUID)
	if errm != nil {
		return errm
	}

	// Fetch user attributes
	attr, err := svc.Services.UserAttrService(nil).GetAll(&u.ID)
	if err != nil {
		return newError(err)
	}

	// Fetch domains the current user has access to, and the corresponding domain users in relation to the user in
	// question
	ds, dus, err := svc.Services.DomainService(nil).ListByDomainUser(&u.ID, &user.ID, user.IsSuperuser, true, "", "", data.SortAsc, -1)
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewUserGetOK().
		WithPayload(&api_general.UserGetOKBody{
			Attributes:  attr,
			DomainUsers: data.SliceToDTOs(dus),
			Domains:     data.SliceToDTOs(ds),
			User:        u.ToDTO(),
		})
}

func UserList(params api_general.UserListParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Fetch pages the user has access to
	us, err := svc.Services.UserService(nil).List(
		swag.StringValue(params.Filter),
		swag.StringValue(params.SortBy),
		data.SortDirection(swag.BoolValue(params.SortDesc)),
		data.PageIndex(params.Page))
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewUserListOK().
		WithPayload(&api_general.UserListOKBody{Users: data.SliceToDTOs(us)})
}

func UserSessionList(params api_general.UserSessionListParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Extract user ID
	userID, errm := parseUUID(params.UUID)
	if errm != nil {
		return errm
	}

	// Fetch user sessions
	uss, err := svc.Services.UserService(nil).ListUserSessions(userID, data.PageIndex(params.Page))
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewUserSessionListOK().WithPayload(data.SliceToDTOs(uss))
}

func UserSessionsExpire(params api_general.UserSessionsExpireParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Extract user ID
	userID, errm := parseUUID(params.UUID)
	if errm != nil {
		return errm
	}

	// Expire user sessions
	if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
		return svc.Services.UserService(tx).ExpireUserSessions(userID)
	}); err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewUserSessionsExpireNoContent()
}

func UserUnlock(params api_general.UserUnlockParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Fetch the user
	u, errm := userGet(params.UUID)
	if errm != nil {
		return errm
	}

	// Don't bother if the user isn't locked
	if u.IsLocked {
		// Update the user
		if err := svc.Services.UserService(nil).UpdateLoginLocked(u.WithLocked(false)); err != nil {
			return newError(err)
		}
	}

	// Succeeded
	return api_general.NewUserUnlockNoContent()
}

func UserUpdate(params api_general.UserUpdateParams, user *data.User) middleware.Responder {
	// Verify the user is a superuser
	if errm := Verifier.UserIsSuperuser(user); errm != nil {
		return errm
	}

	// Fetch the user
	u, errm := userGet(params.UUID)
	if errm != nil {
		return errm
	}

	// Verify the user being updated is not a system account
	if errm := Verifier.UserIsNotSystem(u); errm != nil {
		return errm
	}

	// Email, name, password, website can only be updated for a local user (email and name are mandatory)
	dto := params.Body.User
	email := data.EmailToString(dto.Email)
	name := strings.TrimSpace(dto.Name)
	password := dto.Password
	website := data.URIToString(dto.WebsiteURL)
	if u.IsLocal() {
		// Validate the email change
		if errm := Verifier.UserCanChangeEmailTo(u, email); errm != nil {
			return errm
		}

		// Validate the name
		if name == "" {
			return exmodels.ErrorInvalidPropertyValue.WithDetails("name")
		}
		u.
			WithEmail(email).
			WithName(name).
			WithWebsiteURL(website)

		// Update password only if it's provided
		if password != "" {
			u.WithPassword(string(password))
		}

		// Federated user
	} else if email != "" {
		return exmodels.ErrorImmutableProperty.WithDetails("email")
	} else if name != "" {
		return exmodels.ErrorImmutableProperty.WithDetails("name")
	} else if password != "" {
		return exmodels.ErrorImmutableProperty.WithDetails("password")
	} else if website != "" {
		return exmodels.ErrorImmutableProperty.WithDetails("websiteUrl")
	}

	// A user cannot revoke their own superuser or confirmed status
	if user.ID == u.ID {
		if !dto.IsSuperuser {
			return exmodels.ErrorSelfOperation.WithDetails("revoke superuser")
		} else if !dto.Confirmed {
			return exmodels.ErrorSelfOperation.WithDetails("remove confirmed status")
		}
	}

	// Update user properties
	u.WithConfirmed(dto.Confirmed).
		WithRemarks(strings.TrimSpace(dto.Remarks)).
		WithSuperuser(dto.IsSuperuser).
		WithLangID(swag.StringValue(dto.LangID))

	// Persist the user
	if err := svc.Services.UserService(nil).Update(u); err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewUserUpdateOK().WithPayload(&api_general.UserUpdateOKBody{User: u.ToDTO()})
}

// userGet parses a string UUID and fetches the corresponding user
func userGet(id strfmt.UUID) (*data.User, *exmodels.Error) {
	// Extract user ID
	userID, errm := parseUUID(id)
	if errm != nil {
		return nil, errm
	}

	// Fetch the user
	user, err := svc.Services.UserService(nil).FindUserByID(userID)
	if err != nil {
		return nil, newError(err)
	}

	// Succeeded
	return user, nil
}

// userGetOptional parses a pointer to string UUID and fetches the corresponding user, or nil if the pointer was nil
func userGetOptional(pid *strfmt.UUID) (*data.User, *exmodels.Error) {
	// Return nil if nil input is provided
	if pid == nil {
		return nil, nil
	}

	// Parse the ID and fetch the user otherwise
	return userGet(*pid)
}

// updateUserGravatar fetches the user's avatar, as a non-customised one, if Gravatar is enabled, ignoring any error. It
// tries to do that synchronously to let the user see their avatar right away, but will turn asynchronous after a
// timeout
func updateUserGravatar(u *data.User) {
	if svc.Services.DynConfigService().GetBool(data.ConfigKeyIntegrationsUseGravatar) {
		// Avatar update is intentionally being run outside of any transaction: firstly, the user record needs to be
		// committed in any preceding transaction (it may not even exist before that); secondly, it's a background
		// operation that takes an unknown amount of time, and may eventually fail
		svc.Services.AvatarService(nil).SetFromGravatarAsync(&u.ID, u.Email, false)
	}
}
