package handlers

import (
	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/swag/conv"
	"github.com/google/uuid"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_general"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/persistence"
	"gitlab.com/comentario/comentario/internal/svc"
	"gitlab.com/comentario/comentario/internal/util"
)

func MailUnsubscribe(params api_general.MailUnsubscribeParams) middleware.Responder {
	// Parse user ID
	uID, errm := parseUUID(params.User)
	if errm != nil {
		return errm
	}

	// Parse domain ID
	dID, errm := parseUUID(params.Domain)
	if errm != nil {
		return errm
	}

	// Parse secret token
	secret, errm := parseUUID(params.Secret)
	if errm != nil {
		return errm
	}

	// Find the domain user
	user, domainUser, err := svc.Services.UserService(nil).FindDomainUserByID(uID, dID)
	if err != nil {
		return newError(err)

		// Make sure the domain user exists
	} else if domainUser == nil {
		return exmodels.ErrorNotFound

		// Make sure the secret checks out
	} else if *secret != user.SecretToken {
		return exmodels.ErrorBadToken
	}

	// Update the domain user properties
	var duChanged bool
	switch svc.MailNotificationKind(params.Kind) {
	// Moderator notifications
	case svc.MailNotificationKindModerator:
		duChanged = domainUser.NotifyModerator
		domainUser.WithNotifyModerator(false)

	// Reply notifications
	case svc.MailNotificationKindReply:
		duChanged = domainUser.NotifyReplies
		domainUser.WithNotifyReplies(false)

	// New comment on page notifications: it's handled on the page level
	case svc.MailNotificationKindNewPageComment:
		// Fetch the page in question
		if p, _, _, errm := domainPageGetDomainUser(conv.Value(params.Page), user); errm != nil {
			return errm
			// Update the user's notification setting for the page
		} else if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
			return svc.Services.PageService(tx).UpdateUserSettings(&p.ID, &user.ID, false)
		}); err != nil {
			return newError(err)
		}

	// Comment status notifications
	case svc.MailNotificationKindCommentStatus:
		duChanged = domainUser.NotifyCommentStatus
		domainUser.WithNotifyCommentStatus(false)
	}

	// Persist the changes, if any
	if duChanged {
		if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
			return svc.Services.DomainService(tx).UserModify(domainUser)
		}); err != nil {
			return newError(err)
		}
	}

	// Succeeded: redirect to the homepage
	return api_general.NewMailUnsubscribeTemporaryRedirect().
		WithLocation(svc.Services.I18nService().FrontendURL(user.LangID, "", map[string]string{"unsubscribed": "true"}))
}

// sendNewCommentNotifications sends notifications about a new comment
func sendNewCommentNotifications(domain *data.Domain, page *data.DomainPage, comment *data.Comment, commenter *data.User) {
	// Make a map of users to get notified, with the corresponding notification kind. The purpose of this is avoiding
	// sending double (or even triple) notifications about the same comment to the same user
	type recipient struct {
		*data.User
		canMod bool
		kind   svc.MailNotificationKind
	}
	recipients := map[uuid.UUID]recipient{}
	addRecipient := func(u *data.User, canMod bool, kind svc.MailNotificationKind) {
		// Never email the author of the comment
		if u.ID != commenter.ID {
			// Skip any user already on the list
			if _, ok := recipients[u.ID]; !ok {
				recipients[u.ID] = recipient{u, canMod, kind}
			}
		}
	}

	// If we notify about every comment or comments pending moderation and the comment isn't approved yet, add
	// moderators to the recipient map
	if domain.ModNotifyPolicy == data.DomainModNotifyPolicyAll || comment.IsPending && domain.ModNotifyPolicy == data.DomainModNotifyPolicyPending {
		// Fetch domain moderators to be notified
		if mods, err := svc.Services.UserService(nil).ListDomainModerators(&domain.ID, true); err == nil {
			for _, mod := range mods {
				addRecipient(mod, true, svc.MailNotificationKindModerator)
			}
		}
	}

	// If the comment is approved (and hence visible to non-moderator users)
	if comment.IsApproved {
		// If it's a reply, add the parent comment's author to the addressees for a reply
		// notification
		if !comment.IsRoot() {
			// Fetch the parent comment
			if parentComment, err := svc.Services.CommentService(nil).FindByID(&comment.ParentID.UUID); err == nil {
				// No reply notifications for anonymous users and self replies
				if !parentComment.IsAnonymous() && parentComment.UserCreated.UUID != commenter.ID {
					// Find the parent commenter user and the corresponding domain user
					if parentUser, parentDomainUser, err := svc.Services.UserService(nil).FindDomainUserByID(&parentComment.UserCreated.UUID, &domain.ID); err == nil {
						// Don't send notification if reply notifications are turned off for that user
						if parentDomainUser == nil || parentDomainUser.NotifyReplies {
							addRecipient(parentUser, parentUser.IsSuperuser || parentDomainUser.CanModerate(), svc.MailNotificationKindReply)
						}
					}
				}
			}
		}

		// Finally, collect all users opted in for new comment notifications on this particular page
		if us, err := svc.Services.PageService(nil).ListAllPageUsers(&page.ID, true); err == nil {
			for _, u := range us {
				addRecipient(u, false, svc.MailNotificationKindNewPageComment)
			}
		}
	}

	// Send out notifications, skipping over any errors
	for _, r := range recipients {
		_ = svc.Services.MailService().SendCommentNotification(r.kind, r.User, r.canMod, domain, page, comment, commenter.Name)
	}
}

// sendCommentStatusNotifications sends a notification about comment status change
func sendCommentStatusNotifications(domain *data.Domain, page *data.DomainPage, comment *data.Comment) error {
	// No notifications for anonymous comments
	if comment.IsAnonymous() {
		return nil

		// Find the commenter user and the corresponding domain user
	} else if commenter, domainUser, err := svc.Services.UserService(nil).FindDomainUserByID(&comment.UserCreated.UUID, &domain.ID); err != nil {
		return err

		// Don't send notification if comment status notifications are turned off
	} else if domainUser != nil && !domainUser.NotifyCommentStatus {
		return nil

		// Send a comment status notification
	} else {
		return svc.Services.MailService().SendCommentNotification(
			svc.MailNotificationKindCommentStatus,
			commenter,
			false,
			domain,
			page,
			comment,
			commenter.Name)
	}
}

// sendConfirmationEmail sends an email containing a confirmation link to the given user
func sendConfirmationEmail(tx *persistence.DatabaseTx, user *data.User) *exmodels.Error {
	// Don't bother if the user is already confirmed
	if user.Confirmed {
		return nil
	}

	// Create a new confirmation token
	token, err := data.NewToken(&user.ID, data.TokenScopeConfirmEmail, util.UserConfirmEmailDuration, false)
	if err != nil {
		return newError(err)
	}

	// Persist the token
	if err := svc.Services.TokenService(tx).Create(token); err != nil {
		return newError(err)
	}

	// Send a confirmation email
	if err = svc.Services.MailService().SendConfirmEmail(user, token); err != nil {
		return newError(err)
	}

	// Succeeded
	return nil
}

// sendEmailUpdateConfirmation sends an email containing a link for changing the email, to the given user
func sendEmailUpdateConfirmation(user *data.User, newEmail string) *exmodels.Error {
	// Create a new confirmation token
	token, err := data.NewToken(&user.ID, data.TokenScopeConfirmEmailUpdate, util.UserConfirmEmailDuration, false)
	if err != nil {
		return newError(err)
	}

	// Persist the token
	if err := svc.Services.TokenService(nil).Create(token); err != nil {
		return newError(err)
	}

	// Send a confirmation email
	if err = svc.Services.MailService().SendEmailUpdateConfirmEmail(user, token, newEmail, signUserEmailUpdate(user, newEmail)); err != nil {
		return newError(err)
	}

	// Succeeded
	return nil
}
