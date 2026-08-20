package handlers

import (
	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/strfmt"
	"github.com/go-openapi/swag/conv"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/models"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_general"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/persistence"
	"gitlab.com/comentario/comentario/internal/svc"
)

func DomainUserDelete(params api_general.DomainUserDeleteParams, user *data.User) middleware.Responder {
	// Find the domain user
	domainID, errm := parseUUID(*params.Body.DomainID)
	if errm != nil {
		return errm
	}
	u, du, errm := domainUserGet(*params.Body.DomainID, params.UUID, user)
	if errm != nil {
		return errm
	}

	// Verify the user being deleted isn't a system account (which shouldn't ever have a domain user, but at least a
	// sanity check)
	if errm := Verifier.UserIsNotSystem(u); errm != nil {
		return errm
	}

	// Only a superuser is allowed to remove themselves from a domain
	if !user.IsSuperuser && du.UserID == user.ID {
		return exmodels.ErrorSelfOperation
	}

	// Unlink the user from the domain, optionally deleting their comments in it
	var cntDel int64
	if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
		// Delete or purge the user's comments in the domain, if requested
		if params.Body.DeleteComments {
			var err error
			if params.Body.PurgeComments {
				if cntDel, err = svc.Services.CommentService(tx).DeleteByUser(&du.UserID, domainID); err != nil {
					return err
				}
			} else if cntDel, err = svc.Services.CommentService(tx).MarkDeletedByUser(&user.ID, &du.UserID, domainID); err != nil {
				return err
			}
		}

		// Remove the domain user record
		return svc.Services.DomainService(tx).UserRemove(&du.UserID, domainID)
	}); err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewDomainUserDeleteOK().WithPayload(&api_general.DomainUserDeleteOKBody{CountDeletedComments: cntDel})
}

func DomainUserGet(params api_general.DomainUserGetParams, user *data.User) middleware.Responder {
	// Find the domain user and the user
	if u, du, errm := domainUserGet(params.Domain, params.UUID, user); errm != nil {
		return errm

	} else {
		// Succeeded
		return api_general.NewDomainUserGetOK().
			WithPayload(&api_general.DomainUserGetOKBody{DomainUser: du.ToDTO(), User: u.ToDTO()})
	}
}

func DomainUserList(params api_general.DomainUserListParams, user *data.User) middleware.Responder {
	// Find the domain and verify the user's privileges
	domain, _, errm := domainGetWithUser(params.Domain, user, true)
	if errm != nil {
		return errm
	}

	// Fetch domain users and corresponding users
	um, dus, err := svc.Services.UserService(nil).ListByDomain(
		&domain.ID,
		user.IsSuperuser,
		models.DomainUserRole(conv.Value(params.Role)),
		conv.Value(params.Filter),
		conv.Value(params.SortBy),
		data.SortDirection(conv.Value(params.SortDesc)),
		data.PageIndex(params.Page))
	if err != nil {
		return newError(err)
	}

	// Convert user map into a DTO slice
	us := make([]*models.User, 0, len(um))
	for _, u := range um {
		us = append(us, u.ToDTO())
	}

	// Succeeded
	return api_general.NewDomainUserListOK().
		WithPayload(&api_general.DomainUserListOKBody{
			DomainUsers: data.SliceToDTOs[*data.DomainUser, *models.DomainUser](dus),
			Users:       us,
		})
}

func DomainUserUpdate(params api_general.DomainUserUpdateParams, user *data.User) middleware.Responder {
	// Find the domain user
	_, du, errm := domainUserGet(*params.Body.DomainID, params.UUID, user)
	if errm != nil {
		return errm
	}

	// Only a superuser is allowed to change their own role
	role := params.Body.Role
	if !user.IsSuperuser && du.UserID == user.ID && du.Role() != role {
		return exmodels.ErrorSelfOperation
	}

	// Update the domain user
	du.WithRole(role).
		WithNotifyReplies(params.Body.NotifyReplies).
		WithNotifyModerator(params.Body.NotifyModerator).
		WithNotifyCommentStatus(params.Body.NotifyCommentStatus).
		WithCustomName(params.Body.CustomName)
	err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
		return svc.Services.DomainService(tx).UserModify(du)
	})
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_general.NewDomainUserUpdateNoContent()
}

// domainUserGet finds and returns the domain user and the user (cloned with proper clearance) by specified domain ID
// and user ID, verifying the user can manage the domain
func domainUserGet(domainID, userID strfmt.UUID, curUser *data.User) (*data.User, *data.DomainUser, *exmodels.Error) {
	// Find the domain and verify the user's privileges
	if domain, curDU, errm := domainGetWithUser(domainID, curUser, true); errm != nil {
		return nil, nil, errm

		// Parse user ID
	} else if uID, errm := parseUUID(userID); errm != nil {
		return nil, nil, errm

		// Find the domain user
	} else if u, du, err := svc.Services.UserService(nil).FindDomainUserByID(uID, &domain.ID); err != nil {
		return nil, nil, newError(err)

		// Make sure the domain user exists
	} else if du == nil {
		return nil, nil, exmodels.ErrorNotFound

	} else {
		// Succeeded
		return u.CloneWithClearance(curUser.IsSuperuser, curDU.IsAnOwner(), curDU.IsAModerator()), du, nil
	}
}
