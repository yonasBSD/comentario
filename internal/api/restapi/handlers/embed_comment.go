package handlers

import (
	"errors"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/strfmt"
	"github.com/go-openapi/swag/conv"
	"github.com/google/uuid"
	"gitlab.com/comentario/comentario/extend/plugin"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/api/models"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations/api_embed"
	"gitlab.com/comentario/comentario/internal/config"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/persistence"
	"gitlab.com/comentario/comentario/internal/svc"
	"gitlab.com/comentario/comentario/internal/util"
)

func EmbedCommentCount(params api_embed.EmbedCommentCountParams) middleware.Responder {
	// Use domain ID whenever provided
	var domain *data.Domain
	var err error
	if id := params.Body.DomainID; id != "" {
		if dID, errm := parseUUID(id); errm != nil {
			return errm
		} else if domain, err = svc.Services.DomainService(nil).FindByID(dID); err != nil {
			return newError(err)
		}
	}

	// If no domain ID, it means the host is mandatory
	if domain == nil {
		if host := string(params.Body.Host); host == "" {
			return exmodels.ErrorMissingPropertyValue.WithDetails("host")

			// Fetch the domain and its user using the host value
		} else if domain, err = svc.Services.DomainService(nil).FindByHost(host); errors.Is(err, svc.ErrNotFound) {
			// No domain found for this host
			return exmodels.ErrorUnknownHost

		} else if err != nil {
			// Any other error
			return newError(err)
		}
	}

	// Validate the request origin against the domain's allowed origins
	if errm := Verifier.DomainOrigin(domain, params.HTTPRequest); errm != nil {
		return errm
	}

	// Fetch comment counts
	cc, err := svc.Services.PageService(nil).CommentCounts(&domain.ID, util.ToStringSlice(params.Body.Paths))
	if err != nil {
		return newError(err)
	}

	// Succeeded
	return api_embed.NewEmbedCommentCountOK().WithPayload(&api_embed.EmbedCommentCountOKBody{CommentCounts: cc})
}

func EmbedCommentDelete(params api_embed.EmbedCommentDeleteParams, user *data.User) middleware.Responder {
	// Delete the comment
	if errm := commentDelete(params.UUID, user); errm != nil {
		return errm
	}

	// Succeeded
	return api_embed.NewEmbedCommentDeleteNoContent()
}

// embedCommentVisible returns whether the given comment may be seen by the given user in the embedded comment list. It
// mirrors the per-comment filtering EmbedCommentList applies via ListWithCommenters, namely a comment is invisible when:
//   - it's rejected
//   - it's deleted and deleted comments are configured to be hidden
//   - it's pending and the user is neither a moderator nor its author
func embedCommentVisible(comment *data.Comment, user *data.User, moderator, showDeleted bool) bool {
	switch {
	// Rejected
	case !comment.IsPending && !comment.IsApproved:
		return false

	// Deleted while deleted comments are hidden
	case comment.IsDeleted && !showDeleted:
		return false

	// Pending: only the moderator and the author may see it. NB: an anonymous user never counts as the author, as that
	// would expose every other anonymous user's pending comments
	case comment.IsPending && !moderator:
		return !user.IsAnonymous() && comment.UserCreated.Valid && comment.UserCreated.UUID == user.ID
	}
	return true
}

func EmbedCommentGet(params api_embed.EmbedCommentGetParams) middleware.Responder {
	// Try to authenticate the user
	user, _, err := svc.Services.AuthService(nil).GetUserSessionBySessionHeader(params.HTTPRequest)
	if err != nil {
		// Failed, consider the user anonymous
		user = data.AnonymousUser
	}

	// Find the comment and related objects
	comment, page, domain, domainUser, errm := commentGetCommentPageDomainUser(params.UUID, &user.ID)
	if errm != nil {
		return errm
	}

	// To be consistent with the way the comment list works, return a "404 Not Found" when the comment isn't visible to
	// the user
	moderator := user.IsSuperuser || domainUser.CanModerate()
	showDeleted := svc.Services.DomainConfigService(nil).GetBool(&domain.ID, data.DomainConfigKeyShowDeletedComments)
	if !embedCommentVisible(comment, user, moderator, showDeleted) {
		return exmodels.ErrorNotFound
	}

	// Also hide the comment when any of its ancestors is invisible: the comment list drops such orphans (recursively),
	// so returning them here would let the client render a comment that a page reload would make disappear
	cs := svc.Services.CommentService(nil)
	for cur := comment; cur.ParentID.Valid; {
		parent, err := cs.FindByID(&cur.ParentID.UUID)
		if err != nil {
			// A missing parent means a broken tree, which makes the comment an orphan just the same
			return newError(err)
		} else if !embedCommentVisible(parent, user, moderator, showDeleted) {
			return exmodels.ErrorNotFound
		}
		cur = parent
	}

	// Find the comment author, if any
	var cr *models.Commenter
	if comment.UserCreated.Valid {
		// Anonymous commenter
		if comment.UserCreated.UUID == data.AnonymousUser.ID {
			cr = data.AnonymousUser.ToCommenter(true, false)

			// Non-anonymous, existing user: fetch it
		} else if u, du, err := svc.Services.UserService(nil).FindDomainUserByID(&comment.UserCreated.UUID, &domain.ID); err != nil {
			return newError(err)

		} else {
			// Convert to Commenter
			cr = u.
				CloneWithClearance(user.IsSuperuser, domainUser.IsAnOwner(), domainUser.IsAModerator()).
				ToCommenter(du.IsACommenter(), du.IsAModerator())
		}
	}

	// Succeeded
	return api_embed.NewEmbedCommentGetOK().WithPayload(&api_embed.EmbedCommentGetOKBody{
		Comment:   comment.CloneWithClearance(user, domainUser).ToDTO(domain.IsHTTPS, domain.Host, page.Path),
		Commenter: cr,
	})
}

func EmbedCommentList(params api_embed.EmbedCommentListParams) middleware.Responder {
	// Try to authenticate the user
	user, _, err := svc.Services.AuthService(nil).GetUserSessionBySessionHeader(params.HTTPRequest)
	if err != nil {
		// Failed, consider the user anonymous
		user = data.AnonymousUser
	}

	// Fetch the domain and its user either by domain ID or host
	domain, domainUser, errm := embedDomainGet(params.Body.DomainID, string(params.Body.Host), &user.ID)
	if errm != nil {
		return errm
	}

	// Validate the request origin against the domain's allowed origins
	if errm := Verifier.DomainOrigin(domain, params.HTTPRequest); errm != nil {
		return errm
	}

	// Fetch the page, registering a new pageview
	page, pageAdded, err := svc.Services.PageService(nil).UpsertByDomainPath(domain, data.PathToString(params.Body.Path), "", params.HTTPRequest)
	if err != nil {
		return newError(err)
	}

	// Fetch user's settings, unless it's a new page; use the default settings otherwise
	dpu := data.DefaultDomainPageUser(&page.ID, &user.ID)
	if !pageAdded {
		if dpu, err = svc.Services.PageService(nil).GetUserSettings(&page.ID, &user.ID); err != nil {
			return newError(err)
		}
	}

	// Obtain domain config
	dc, err := svc.Services.DomainConfigService(nil).GetAll(&domain.ID)
	if err != nil {
		return newError(err)
	}

	// Prepare page info
	pageInfo := &models.PageInfo{
		AuthAnonymous:               domain.AuthAnonymous,
		AuthLocal:                   domain.AuthLocal,
		AuthSso:                     domain.AuthSSO,
		AuthUnregisteredRequireName: dc.GetBool(data.DomainConfigKeyUnregisteredRequireName),
		BaseDocsURL:                 config.ServerConfig.BaseDocsURL,
		CommentCustomNameModerator:  dc.GetBool(data.DomainConfigKeyCommentCustomNameModerator),
		CommentDeletionAuthor:       dc.GetBool(data.DomainConfigKeyCommentDeletionAuthor),
		CommentDeletionModerator:    dc.GetBool(data.DomainConfigKeyCommentDeletionModerator),
		CommentEditingAuthor:        dc.GetBool(data.DomainConfigKeyCommentEditingAuthor),
		CommentEditingModerator:     dc.GetBool(data.DomainConfigKeyCommentEditingModerator),
		DefaultLangID:               util.DefaultLanguage.String(),
		DefaultSort:                 models.CommentSort(domain.DefaultSort),
		DomainID:                    strfmt.UUID(domain.ID.String()),
		DomainName:                  domain.DisplayName(),
		EnableCommentVoting:         dc.GetBool(data.DomainConfigKeyEnableCommentVoting),
		EnableRss:                   dc.GetBool(data.DomainConfigKeyRSSEnabled),
		FederatedSignupEnabled:      dc.GetBool(data.DomainConfigKeyFederatedSignupEnabled),
		IsDomainReadonly:            domain.IsReadonly,
		IsPageReadonly:              page.IsReadonly,
		LiveUpdateEnabled:           svc.Services.WebSocketsService().Active(),
		LocalSignupEnabled:          dc.GetBool(data.DomainConfigKeyLocalSignupEnabled),
		MarkdownImagesEnabled:       dc.GetBool(data.DomainConfigKeyMarkdownImagesEnabled),
		MarkdownLinksEnabled:        dc.GetBool(data.DomainConfigKeyMarkdownLinksEnabled),
		MarkdownSpoilersEnabled:     dc.GetBool(data.DomainConfigKeyMarkdownSpoilersEnabled),
		MarkdownTablesEnabled:       dc.GetBool(data.DomainConfigKeyMarkdownTablesEnabled),
		MaxCommentLength:            int64(dc.GetInt(data.DomainConfigKeyMaxCommentLength)),
		NotifyNewComments:           dpu.NotifyNewComments,
		PageID:                      strfmt.UUID(page.ID.String()),
		PrivacyPolicyURL:            config.ServerConfig.PrivacyPolicyURL,
		ShowDeletedComments:         dc.GetBool(data.DomainConfigKeyShowDeletedComments),
		ShowLoginForUnauth:          dc.GetBool(data.DomainConfigKeyShowLoginForUnauth),
		SsoNonInteractive:           domain.SSONonInteractive,
		SsoSignupEnabled:            dc.GetBool(data.DomainConfigKeySsoSignupEnabled),
		SsoURL:                      domain.SSOURL,
		TermsOfServiceURL:           config.ServerConfig.TermsOfServiceURL,
		Version:                     svc.Services.VersionService().CurrentVersion(),
	}

	// Fetch the domain's identity providers
	if idpIDs, err := svc.Services.DomainService(nil).ListDomainFederatedIdPs(&domain.ID); err != nil {
		return newError(err)
	} else {
		// Make a list of identity providers whose IDs are on the list
		for _, idpID := range idpIDs {
			if _, ok, _, fidp := config.GetFederatedIdP(idpID); ok {
				pageInfo.Idps = append(pageInfo.Idps, fidp.ToDTO())
			}
		}
	}

	// Fire a "before" event if the plugin manager is active
	pMgr := svc.Services.PluginManager()
	if pMgr.Active() {
		if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
			e := &plugin.DomainBeforeEmbedCommentListEvent{}
			e.SetDomain(domain.ToPluginDomain())
			e.SetDomainPage(page.ToPluginDomainPage())

			// Handle the event
			return pMgr.HandleEvent(e, tx)
		}); err != nil {
			return newError(err)
		}
	}

	// Fetch comments and commenters
	comments, commenterMap, err := svc.Services.CommentService(nil).ListWithCommenters(
		user,
		domainUser,
		&domain.ID,
		&page.ID,
		nil,
		nil,
		true,
		true,
		false, // Don't include rejected: no one's interested in spam
		svc.Services.DomainConfigService(nil).GetBool(&domain.ID, data.DomainConfigKeyShowDeletedComments),
		true, // Filter out orphans (they won't show up on the client anyway)
		"",
		"",
		data.SortAsc,
		-1)
	if err != nil {
		return newError(err)
	}

	// Register a view in domain statistics in the background, ignoring any error (pageviews are already incremented in
	// the upsert above). Skipped when page view gathering is disabled
	if !config.ServerConfig.Stats.DisablePageViews {
		go func() { _ = svc.Services.DomainService(nil).IncrementCounts(&domain.ID, 0, 1) }()
	}

	// Succeeded
	return api_embed.NewEmbedCommentListOK().WithPayload(&api_embed.EmbedCommentListOKBody{
		Commenters: slices.Collect(maps.Values(commenterMap)),
		Comments:   comments,
		PageInfo:   pageInfo,
	})
}

func EmbedCommentModerate(params api_embed.EmbedCommentModerateParams, user *data.User) middleware.Responder {
	// Update the comment
	if errm := commentModerate(params.UUID, user, false, conv.Value(params.Body.Approve)); errm != nil {
		return errm
	}

	// Succeeded
	return api_embed.NewEmbedCommentModerateNoContent()
}

func EmbedCommentNew(params api_embed.EmbedCommentNewParams) middleware.Responder {
	// Extract domain ID
	domainID, errm := parseUUID(params.Body.DomainID)
	if errm != nil {
		return errm
	}

	// If the comment isn't submitted as a unregistered, authenticate the user
	user := data.AnonymousUser
	if !params.Body.Unregistered {
		if u, _, err := svc.Services.AuthService(nil).GetUserSessionBySessionHeader(params.HTTPRequest); err != nil {
			return exmodels.ErrorUnauthenticated
		} else {
			// Successfully authenticated
			user = u
		}
	}

	// Fetch the domain and the user, creating one if necessary
	domain, domainUser, err := svc.Services.DomainService(nil).FindDomainUserByID(domainID, &user.ID, true)
	if errors.Is(err, svc.ErrNotFound) {
		// No domain found for this host
		return exmodels.ErrorUnknownHost
	} else if err != nil {
		return newError(err)
	}

	// If the domain disallows anonymous commenting, verify the user is authenticated
	if !domain.AuthAnonymous {
		if errm := Verifier.UserIsAuthenticated(user); errm != nil {
			return errm
		}
	}

	// Fetch the page: it must exist at this point, under the assumption that one has to list existing comments prior to
	// adding a new one
	page, err := svc.Services.PageService(nil).FindByDomainPath(&domain.ID, data.PathToString(params.Body.Path))
	if err != nil {
		return newError(err)
	}

	// Parse the parent ID
	var parentID uuid.NullUUID
	if params.Body.ParentID != "" {
		if pid, errm := parseUUID(params.Body.ParentID); errm != nil {
			return errm
		} else {
			parentID.UUID = *pid
			parentID.Valid = true
		}
	}

	// Verify the domain, the page, and the user aren't readonly
	switch {
	case domain.IsReadonly:
		return exmodels.ErrorDomainReadonly
	case page.IsReadonly:
		return exmodels.ErrorPageReadonly
	case domainUser.IsReadonly():
		return exmodels.ErrorUserReadonly
	}

	// Prepare a comment
	comment := &data.Comment{
		ID:          uuid.New(),
		ParentID:    parentID,
		PageID:      page.ID,
		CreatedTime: time.Now().UTC(),
		UserCreated: uuid.NullUUID{UUID: user.ID, Valid: true},
	}

	// Determine the author's name. Unregistered users may send whatever name they like
	dcs := svc.Services.DomainConfigService(nil)
	if params.Body.Unregistered {
		comment.AuthorName = strings.TrimSpace(params.Body.AuthorName)

		// If the domain requires a name for unregistered commenters, verify one has been provided
		if comment.AuthorName == "" && dcs.GetBool(&domain.ID, data.DomainConfigKeyUnregisteredRequireName) {
			return exmodels.ErrorMissingPropertyValue.WithDetails("authorName")
		}

		// Moderators+ can have a custom name if it's allowed in domain config
	} else if domainUser.CustomName != "" && (user.IsSuperuser || domainUser.CanModerate()) && dcs.GetBool(&domain.ID, data.DomainConfigKeyCommentCustomNameModerator) {
		comment.AuthorName = domainUser.CustomName
	}

	// Process the markdown into HTML
	if err := svc.Services.CommentService(nil).SetMarkdown(comment, params.Body.Markdown, &domain.ID, nil); err != nil {
		return newError(err)
	}

	// Store IP and location
	comment.AuthorIP, comment.AuthorCountry = util.UserIPCountry(params.HTTPRequest, !config.ServerConfig.Logging.FullIPs)

	// Determine comment state
	if b, reason, err := svc.Services.PerlustrationService().NeedsModeration(params.HTTPRequest, comment, domain, page, user, domainUser, false); err != nil {
		return newError(err)
	} else if b {
		// Comment needs to be approved
		comment.WithModerated(nil, true, false, reason)
	} else {
		// No need for moderator approval
		comment.WithModerated(&user.ID, false, true, "")
	}

	// Persist a new comment record. No transaction required as it's an atomic operation
	if err := svc.Services.CommentService(nil).Create(comment); err != nil {
		return newError(err)
	}

	// Increment page/domain comment counts in the background, ignoring any error
	go func() {
		_ = svc.Services.PageService(nil).IncrementCounts(&page.ID, 1, 0)
		_ = svc.Services.DomainService(nil).IncrementCounts(&domain.ID, 1, 0)
	}()

	// Notify users via email about this new comment
	go sendNewCommentNotifications(domain, page, comment, user)

	// Notify websocket subscribers
	commentWebSocketNotify(page, comment, "new")

	// Succeeded
	return api_embed.NewEmbedCommentNewOK().WithPayload(&api_embed.EmbedCommentNewOKBody{
		Comment: comment.ToDTO(domain.IsHTTPS, domain.Host, page.Path),
		Commenter: user.
			CloneWithClearance(user.IsSuperuser, domainUser.IsOwner, domainUser.IsModerator).
			ToCommenter(domainUser.IsCommenter, domainUser.IsModerator),
	})
}

func EmbedCommentPreview(params api_embed.EmbedCommentPreviewParams) middleware.Responder {
	// Extract domain ID
	domainID, errm := parseUUID(params.Body.DomainID)
	if errm != nil {
		return errm
	}

	// Render the passed markdown
	c := &data.Comment{}
	if err := svc.Services.CommentService(nil).SetMarkdown(c, params.Body.Markdown, domainID, nil); err != nil {
		return newError(err)
	}

	// Succeeded
	return api_embed.NewEmbedCommentPreviewOK().WithPayload(&api_embed.EmbedCommentPreviewOKBody{HTML: c.HTML})
}

func EmbedCommentSticky(params api_embed.EmbedCommentStickyParams, user *data.User) middleware.Responder {
	// Find the comment and related objects
	comment, page, _, domainUser, errm := commentGetCommentPageDomainUser(params.UUID, &user.ID)
	if errm != nil {
		return errm
	}

	// Verify the user is a moderator
	if errm := Verifier.UserCanModerateDomain(user, domainUser); errm != nil {
		return errm
	}

	// Verify it's a top-level comment
	if !comment.IsRoot() {
		return exmodels.ErrorNoRootComment
	}

	// Update the comment, if necessary
	b := conv.Value(params.Body.Sticky)
	if comment.IsSticky != b {
		if err := svc.Services.CommentService(nil).UpdateSticky(&comment.ID, b); err != nil {
			return newError(err)
		}

		// Notify websocket subscribers
		commentWebSocketNotify(page, comment, "sticky")
	}

	// Succeeded or no change
	return api_embed.NewEmbedCommentStickyNoContent()
}

func EmbedCommentUpdate(params api_embed.EmbedCommentUpdateParams, user *data.User) middleware.Responder {
	// Find the comment and related objects
	comment, page, domain, domainUser, errm := commentGetCommentPageDomainUser(params.UUID, &user.ID)
	if errm != nil {
		return errm
	}

	// Check the user is allowed to update the comment
	if errm := Verifier.UserCanUpdateComment(&domain.ID, user, domainUser, comment); errm != nil {
		return errm
	}

	// If the comment was approved, check the need for moderation again
	unapprove := false
	if !comment.IsPending && comment.IsApproved {
		// Run the approval rules
		if b, s, err := svc.Services.PerlustrationService().NeedsModeration(params.HTTPRequest, comment, domain, page, user, domainUser, true); err != nil {
			return newError(err)
		} else if b {
			unapprove = true
			comment.WithModerated(&user.ID, true, false, s)
		}
	}

	// When editing an own comment, it's possible to update the author's name: moderators+ can have a custom name if
	// it's allowed in domain config, so we either apply that, or remove the name override
	if comment.UserCreated.Valid &&
		comment.UserCreated.UUID == user.ID &&
		domainUser != nil &&
		(user.IsSuperuser || domainUser.CanModerate()) &&
		svc.Services.DomainConfigService(nil).GetBool(&domain.ID, data.DomainConfigKeyCommentCustomNameModerator) {
		comment.AuthorName = domainUser.CustomName
	}

	// Update the comment text/HTML
	if err := svc.Services.WithTx(func(tx *persistence.DatabaseTx) error {
		cSvc := svc.Services.CommentService(tx)
		if err := cSvc.SetMarkdown(comment, params.Body.Markdown, &domain.ID, &user.ID); err != nil {
			return err
		}
		if err := cSvc.Edited(comment); err != nil {
			return err
		}

		// If the comment approval was revoked
		if unapprove {
			return cSvc.Moderated(comment)
		}
		return nil
	}); err != nil {
		return newError(err)
	}

	// Notify websocket subscribers
	commentWebSocketNotify(page, comment, "update")

	// Succeeded
	return api_embed.NewEmbedCommentUpdateOK().
		WithPayload(&api_embed.EmbedCommentUpdateOKBody{
			Comment: comment.ToDTO(domain.IsHTTPS, domain.Host, page.Path),
		})
}

func EmbedCommentVote(params api_embed.EmbedCommentVoteParams, user *data.User) middleware.Responder {
	// Find the comment and the related objects
	comment, page, domain, _, errm := commentGetCommentPageDomainUser(params.UUID, &user.ID)
	if errm != nil {
		return errm
	}

	// Make sure voting is enabled
	if !svc.Services.DomainConfigService(nil).GetBool(&domain.ID, data.DomainConfigKeyEnableCommentVoting) {
		return exmodels.ErrorFeatureDisabled.WithDetails("comment voting")
	}

	// Make sure the user is not voting for their own comment
	if comment.UserCreated.UUID == user.ID {
		return exmodels.ErrorSelfVote
	}

	// Update the vote and the comment
	score, err := svc.Services.CommentService(nil).Vote(&comment.ID, &user.ID, *params.Body.Direction)
	if err != nil {
		return newError(err)
	}

	// Notify websocket subscribers
	commentWebSocketNotify(page, comment, "vote")

	// Succeeded
	return api_embed.NewEmbedCommentVoteOK().WithPayload(&api_embed.EmbedCommentVoteOKBody{Score: int64(score)})
}

// embedDomainGet fetches a domain (and a corresponding user) by domain ID, if provided, otherwise by host
func embedDomainGet(domainUUID strfmt.UUID, host string, userID *uuid.UUID) (*data.Domain, *data.DomainUser, *exmodels.Error) {
	// Use domain ID whenever provided
	if domainUUID != "" {
		if dID, errm := parseUUID(domainUUID); errm != nil {
			return nil, nil, errm
		} else if d, du, err := svc.Services.DomainService(nil).FindDomainUserByID(dID, userID, false); err != nil {
			return nil, nil, newError(err)
		} else {
			// Succeeded
			return d, du, nil
		}
	}

	// No domain ID. It means the host is mandatory
	if host == "" {
		return nil, nil, exmodels.ErrorMissingPropertyValue.WithDetails("host")
	}

	// Fetch the domain and its user using the host value
	if d, du, err := svc.Services.DomainService(nil).FindDomainUserByHost(host, userID, false); errors.Is(err, svc.ErrNotFound) {
		// No domain found for this host
		return nil, nil, exmodels.ErrorUnknownHost

	} else if err != nil {
		// Any other error
		return nil, nil, newError(err)
	} else {
		// Succeeded
		return d, du, nil
	}
}
