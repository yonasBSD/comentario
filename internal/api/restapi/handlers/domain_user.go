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
