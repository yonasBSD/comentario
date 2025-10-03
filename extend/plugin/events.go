// Events used to interact with plugins.
// WARNING: unstable API

package plugin

import "gitlab.com/comentario/comentario/extend/intf"

// UserPayload is implemented by events carrying a user
type UserPayload interface {
	// User payload
	User() *intf.User
	// SetUser updates the user payload
	SetUser(*intf.User)
}

// DomainPayload is implemented by events carrying a domain
type DomainPayload interface {
	// Domain payload
	Domain() *intf.Domain
	// SetDomain updates the domain payload
	SetDomain(*intf.Domain)
}

// DomainPagePayload is implemented by events carrying a domain page
type DomainPagePayload interface {
	// DomainPage payload
	DomainPage() *intf.DomainPage
	// SetDomainPage updates the DomainPage payload
	SetDomainPage(*intf.DomainPage)
}

// ActivateEvent signals the plugin Comentario has readied all resources and is about to start serving the API.
// The plugin may want to start background processes that make use of resources such as database.
type ActivateEvent struct{}

// ShutdownEvent notifies the plugin it has to shut down, by e.g. freeing up resources, closing files etc. Fired when
// the server is about to shut down
type ShutdownEvent struct{}

// ---------------------------------------------------------------------------------------------------------------------

// UserEvent is an event related to user, which implements UserPayload
type UserEvent struct {
	user *intf.User
}

func (e *UserEvent) User() *intf.User {
	return e.user
}

func (e *UserEvent) SetUser(u *intf.User) {
	e.user = u
}

// ---------------------------------------------------------------------------------------------------------------------

// UserBeforeCreateEvent is fired before user creation
type UserBeforeCreateEvent struct {
	UserEvent
}

// UserAfterCreateEvent is fired after user creation
type UserAfterCreateEvent struct {
	UserEvent
}

// UserUpdateEvent is a base event type for events fired on updating a user
type UserUpdateEvent struct {
	UserEvent
}

// UserBeforeUpdateEvent is fired before updating a user
type UserBeforeUpdateEvent struct {
	UserUpdateEvent
}

// UserAfterUpdateEvent is fired after updating a user
type UserAfterUpdateEvent struct {
	UserUpdateEvent
}

// UserBeforeDeleteEvent is fired before user deletion
type UserBeforeDeleteEvent struct {
	UserEvent
}

// UserAfterDeleteEvent is fired after user deletion
type UserAfterDeleteEvent struct {
	UserEvent
}

// UserBanStatusEvent is fired when a user gets banned or unbanned
type UserBanStatusEvent struct {
	UserUpdateEvent
}

// UserBecomesOwnerEvent is fired when a user is about to become an owner of a domain, that is, receives the Owner role
// (e.g., registers a new domain)
type UserBecomesOwnerEvent struct {
	UserUpdateEvent
	DomainEvent
	CountOwnedDomains int // Number of domains the user already owns
}

// UserConfirmedEvent is fired when a user confirms their email
type UserConfirmedEvent struct {
	UserUpdateEvent
}

// UserLoginLockedStatusEvent is fired when a user's LastLogin or Locked status gets changed
type UserLoginLockedStatusEvent struct {
	UserUpdateEvent
}

// UserMadeSuperuserEvent is fired when a user is made a superuser using a command-line option (or equivalent)
type UserMadeSuperuserEvent struct {
	UserUpdateEvent
}

// ---------------------------------------------------------------------------------------------------------------------

// DomainEvent is an event related to domain, which implements DomainPayload
type DomainEvent struct {
	d *intf.Domain
}

func (e *DomainEvent) Domain() *intf.Domain {
	return e.d
}

func (e *DomainEvent) SetDomain(d *intf.Domain) {
	e.d = d
}

// ---------------------------------------------------------------------------------------------------------------------

// DomainBeforeCreateEvent is fired before domain creation
type DomainBeforeCreateEvent struct {
	DomainEvent
}

// DomainAfterCreateEvent is fired after domain creation
type DomainAfterCreateEvent struct {
	DomainEvent
}

// DomainBeforeUpdateEvent is fired before updating a domain
type DomainBeforeUpdateEvent struct {
	DomainEvent
}

// DomainAfterUpdateEvent is fired after updating a domain
type DomainAfterUpdateEvent struct {
	DomainEvent
}

// DomainBeforeDeleteEvent is fired before domain deletion
type DomainBeforeDeleteEvent struct {
	DomainEvent
}

// DomainAfterDeleteEvent is fired after domain deletion
type DomainAfterDeleteEvent struct {
	DomainEvent
}

// ---------------------------------------------------------------------------------------------------------------------

// DomainPageEvent is an event related to domain page, which implements DomainPayload
type DomainPageEvent struct {
	DomainEvent
	p *intf.DomainPage
}

func (e *DomainPageEvent) DomainPage() *intf.DomainPage {
	return e.p
}

func (e *DomainPageEvent) SetDomainPage(p *intf.DomainPage) {
	e.p = p
}

// ---------------------------------------------------------------------------------------------------------------------

// DomainBeforeEmbedCommentListEvent is fired before serving an embedded comment list
type DomainBeforeEmbedCommentListEvent struct {
	DomainPageEvent
}
