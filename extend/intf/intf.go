// Base Comentario interfaces
// WARNING: unstable API

package intf

import (
	"time"

	"github.com/google/uuid"
)

// DisplayableError represents an error that is supposed to be shown to the end user
type DisplayableError interface {
	error
	// Details of the error, if any
	Details() string
	// ID of the error, used to provide a localised message
	ID() string
	// StatusCode returns an HTTP status code to be returned with this error. Optional, when 0, defaults to 400 (Bad
	// Request)
	StatusCode() int
}

// Tx is a transaction
type Tx interface {
	// Commit the running transaction
	Commit() error
	// Rollback the running transaction
	Rollback() error
}

// User represents an authenticated or an anonymous user
type User struct {
	ID          uuid.UUID // Unique user ID
	Email       string    // Unique user email
	Name        string    // User's full name
	LangID      string    // User's interface language ID
	IsSuperuser bool      // Whether the user is a superuser
	Confirmed   bool      // Whether the user's email has been confirmed
	Banned      bool      // Whether the user is banned
	IsLocked    bool      // Whether the user is locked out
}

// Domain represents a Comentario domain
type Domain struct {
	ID         uuid.UUID // Unique record ID
	Name       string    // Domain display name
	Host       string    // Domain host
	IsHTTPS    bool      // Whether HTTPS should be used to resolve URLs on this domain (as opposed to HTTP)
	IsReadonly bool      // Whether the domain is readonly (no new comments are allowed)
}

// DomainPage represents a Comentario domain page
type DomainPage struct {
	ID         uuid.UUID // Unique record ID
	DomainID   uuid.UUID // ID of the domain
	Path       string    // Page path
	Title      string    // Page title
	IsReadonly bool      // Whether the page is readonly (no new comments are allowed)
}

// AttrValues is a key-indexed value map
type AttrValues = map[string]string

// AttrStore allows to store and retrieve attributes consisting of a string key and a string value
type AttrStore interface {
	// FindByAttrValue finds and returns owner IDs that have the given attribute key-value pair
	FindByAttrValue(key, value string) ([]uuid.UUID, error)
	// GetAll returns all attributes of an owner with the given ID
	GetAll(ownerID *uuid.UUID) (AttrValues, error)
	// Set given attribute values for the given owner by key
	Set(ownerID *uuid.UUID, attrs AttrValues) error
	// SetAll sets the owner's attributes to the new values. This is similar to Set(), but it will also remove any
	// attributes not present in attrs
	SetAll(ownerID *uuid.UUID, attrs AttrValues) error
}

// UserStore allows to retrieve Comentario users
type UserStore interface {
	// FindUserByID finds and returns a user by the given user ID. If no user found with that ID, returns (nil, nil)
	FindUserByID(id *uuid.UUID) (*User, error)
}

// DomainStore allows to retrieve Comentario domains
type DomainStore interface {
	// FindAllByOwnerID finds and returns all domains owned by a user with the given ID
	FindAllByOwnerID(id *uuid.UUID) ([]*Domain, error)
	// FindDomainByHost finds and returns a domain by the given host. If no domain found, returns (nil, nil)
	FindDomainByHost(host string) (*Domain, error)
	// FindDomainByID finds and returns a domain by the given ID. If no domain found, returns (nil, nil)
	FindDomainByID(id *uuid.UUID) (*Domain, error)
	// ListAll returns all existing domains
	ListAll() ([]*Domain, error)
}

// StatsStore allows to retrieve Comentario statistics
type StatsStore interface {
	// GetPageViewCount returns total number of page views for the given domain over the given period
	GetPageViewCount(domainID *uuid.UUID, from, to time.Time) (int64, error)
}

// Decoder allows for unmarshalling configuration into a user-defined structure
type Decoder interface {
	Decode(target any) error
}
