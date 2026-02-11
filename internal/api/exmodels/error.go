package exmodels

import (
	"errors"
	"fmt"
	"net/http"

	"github.com/go-openapi/runtime"
	"gitlab.com/comentario/comentario/extend/intf"
)

// Error is a standard model for errors returned by "generic" error responders, implementing middleware.Responder
type Error struct {
	// Unique ID of the error, used to localise the message
	ID string `json:"id"`
	// Message displayed to the end user unless ID is recognised
	Message string `json:"message,omitempty"`
	// Optional details to include in the error message
	Details string `json:"details,omitempty"`
	// Optional HTTP status code. Omitted from the output because already passed in the response header
	Status int `json:"-" xml:"-"`
}

// Error converts this error into an error instance. Accepts a nil receiver, in which case returns nil
func (e *Error) Error() error {
	if e == nil {
		return nil
	}
	return errors.New(e.String())
}

// String returns a user-friendly error description
func (e *Error) String() string {
	s := e.Message
	if e.Details != "" {
		s += " (" + e.Details + ")"
	}
	return s
}

// WithDetails returns a copy of the error with added details
func (e *Error) WithDetails(details string) *Error {
	c := *e
	c.Details = details
	return &c
}

// WithDetailsf is like WithDetails(), but takes a format string with arguments
func (e *Error) WithDetailsf(format string, args ...any) *Error {
	return e.WithDetails(fmt.Sprintf(format, args...))
}

// WithStatus returns a copy of the error with status replaced
func (e *Error) WithStatus(status int) *Error {
	c := *e
	c.Status = status
	return &c
}

func (e *Error) WriteResponse(writer http.ResponseWriter, producer runtime.Producer) {
	// Blame it on the client by default
	code := e.Status
	if code == 0 {
		code = http.StatusBadRequest
	}

	// Write out header
	writer.WriteHeader(code)

	// Write out the error content
	if err := producer.Produce(writer, e); err != nil {
		panic(err) // Let the recovery middleware deal with this
	}
}

var (
	ErrorBadToken              = &Error{ID: "bad-token", Message: "Token is missing or invalid", Status: http.StatusUnauthorized}
	ErrorDeletingLastSuperuser = &Error{ID: "deleting-last-superuser", Message: "Can't delete the last superuser in the system"}
	ErrorDeletingLastOwner     = &Error{ID: "deleting-last-owner", Message: "Can't delete the last owner in domain(s)"}
	ErrorDomainReadonly        = &Error{ID: "domain-readonly", Message: "This domain is read-only", Status: http.StatusForbidden}
	ErrorDomainVerification    = &Error{ID: "domain-verification", Message: "Domain verification failed", Status: http.StatusForbidden}
	ErrorEmailAlreadyExists    = &Error{ID: "email-already-exists", Message: "This email address is already registered", Status: http.StatusUnauthorized}
	ErrorEmailUpdateForbidden  = &Error{ID: "email-update-forbidden", Message: "You're not allowed to change email", Status: http.StatusForbidden}
	ErrorEmailNotConfirmed     = &Error{ID: "email-not-confirmed", Message: "User's email address is not confirmed yet"}
	ErrorFeatureDisabled       = &Error{ID: "feature-disabled", Message: "This feature is disabled", Status: http.StatusForbidden}
	ErrorHostAlreadyExists     = &Error{ID: "host-already-exists", Message: "This host is already registered"}
	ErrorIdPUnconfigured       = &Error{ID: "idp-unconfigured", Message: "Identity provider isn't configured"}
	ErrorIdPUnknown            = &Error{ID: "idp-unknown", Message: "Unknown identity provider"}
	ErrorImmutableAccount      = &Error{ID: "immutable-account", Message: "Account cannot be updated"}
	ErrorImmutableProperty     = &Error{ID: "immutable-property", Message: "Property cannot be updated"}
	ErrorInputTooLarge         = &Error{ID: "input-too-large", Message: "Input data is too large"}
	ErrorInvalidCredentials    = &Error{ID: "invalid-credentials", Message: "Wrong password or user doesn't exist", Status: http.StatusUnauthorized}
	ErrorInvalidInputData      = &Error{ID: "invalid-input-data", Message: "Invalid input data provided"}
	ErrorInvalidPropertyValue  = &Error{ID: "invalid-prop-value", Message: "Value of the property is invalid"}
	ErrorInvalidUUID           = &Error{ID: "invalid-uuid", Message: "Invalid UUID value"}
	ErrorLoginLocally          = &Error{ID: "login-locally", Message: "There's already a registered account with this email. Please login with your email and password instead", Status: http.StatusUnauthorized}
	ErrorLoginUsingIdP         = &Error{ID: "login-using-idp", Message: "There's already a registered account with this email. Please login via the correct federated identity provider instead", Status: http.StatusUnauthorized}
	ErrorLoginUsingSSO         = &Error{ID: "login-using-sso", Message: "There's already a registered account with this email. Please login via SSO", Status: http.StatusUnauthorized}
	ErrorMissingPropertyValue  = &Error{ID: "missing-prop-value", Message: "Required property value is missing"}
	ErrorNewOwnersForbidden    = &Error{ID: "new-owners-forbidden", Message: "New owner users are forbidden", Status: http.StatusForbidden}
	ErrorNoLocalUser           = &Error{ID: "no-local-user", Message: "User is not locally authenticated"}
	ErrorNoRootComment         = &Error{ID: "no-root-comment", Message: "Comment is not a root comment"}
	ErrorNoSuperuser           = &Error{ID: "no-superuser", Message: "User is not a superuser", Status: http.StatusForbidden}
	ErrorNotAllowed            = &Error{ID: "not-allowed", Message: "This action is forbidden", Status: http.StatusForbidden}
	ErrorNotDomainOwner        = &Error{ID: "not-domain-owner", Message: "User is not a domain owner", Status: http.StatusForbidden}
	ErrorNotFound              = &Error{ID: "not-found", Message: "Object not found", Status: http.StatusNotFound}
	ErrorNotModerator          = &Error{ID: "not-moderator", Message: "User is not a moderator", Status: http.StatusForbidden}
	ErrorPagePathAlreadyExists = &Error{ID: "page-path-already-exists", Message: "This page path is already used by another page"}
	ErrorPageReadonly          = &Error{ID: "page-readonly", Message: "This page is read-only", Status: http.StatusForbidden}
	ErrorSelfOperation         = &Error{ID: "self-operation", Message: "You cannot do this to yourself"}
	ErrorSelfVote              = &Error{ID: "self-vote", Message: "You cannot vote for your own comment", Status: http.StatusForbidden}
	ErrorSignupsForbidden      = &Error{ID: "signups-forbidden", Message: "New signups are forbidden", Status: http.StatusForbidden}
	ErrorSSOMisconfigured      = &Error{ID: "sso-misconfigured", Message: "Domain's SSO configuration is invalid"}
	ErrorUnauthenticated       = &Error{ID: "unauthenticated", Message: "User isn't authenticated", Status: http.StatusUnauthorized}
	ErrorUnauthorized          = &Error{ID: "unauthorized", Message: "You are not allowed to perform this operation", Status: http.StatusUnauthorized}
	ErrorUnknown               = &Error{ID: "unknown-error", Message: "Internal server error", Status: http.StatusInternalServerError}
	ErrorUnknownHost           = &Error{ID: "unknown-host", Message: "Unknown host", Status: http.StatusForbidden}
	ErrorUserBanned            = &Error{ID: "user-banned", Message: "User is banned"}
	ErrorUserLocked            = &Error{ID: "user-locked", Message: "User is locked", Status: http.StatusForbidden}
	ErrorUserReadonly          = &Error{ID: "user-readonly", Message: "This user is read-only on this domain", Status: http.StatusForbidden}
	ErrorWrongCurPassword      = &Error{ID: "wrong-cur-password", Message: "Wrong current password"}
	ErrorXSRFTokenInvalid      = &Error{ID: "xsrf-token-invalid", Message: "XSRF token is missing or invalid", Status: http.StatusForbidden}
)

// ErrorFrom creates a new Error from the provided error, recognising instances of intf.DisplayableError and converting
// them properly, with all other errors converted into ErrorUnknown
func ErrorFrom(err error) *Error {
	// Check if it's a displayable error
	if de, ok := errors.AsType[intf.DisplayableError](err); ok {
		return &Error{ID: de.ID(), Message: de.Error(), Status: de.StatusCode(), Details: de.Details()}
	}

	// Default to Internal Server Error
	return ErrorUnknown
}
