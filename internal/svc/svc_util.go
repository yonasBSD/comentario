package svc

import (
	"database/sql"
	"errors"
	"net/http"

	"github.com/op/go-logging"
	"gitlab.com/comentario/comentario/internal/util"
)

// logger represents a package-wide logger instance
var logger = logging.MustGetLogger("svc")

var (
	ErrCommentTooLong = &displayableError{error: errors.New("comment text is too long"), id: "comment-text-too-long", statusCode: http.StatusUnprocessableEntity}
	ErrNotFound       = &displayableError{error: errors.New("object not found"), id: "not-found", statusCode: http.StatusNotFound}
	ErrResourceFetch  = &displayableError{error: errors.New("failed to fetch resource"), id: "resource-fetch-failed", statusCode: http.StatusBadGateway}
)

// displayableError implements intf.DisplayableError
type displayableError struct {
	error
	details    string
	id         string
	statusCode int
}

func (e *displayableError) Details() string {
	return e.details
}

func (e *displayableError) ID() string {
	return e.id
}

func (e *displayableError) StatusCode() int {
	return e.statusCode
}

// WithError returns a copy of this instance, with error replaced
func (e *displayableError) WithError(err error) *displayableError {
	c := *e
	c.error = err
	return &c
}

// translateDBErrors "translates" database errors into a service error, picking the first non-nil error and logging it
func translateDBErrors(op string, errs ...error) error {
	err := util.CheckErrors(errs...)
	if err == nil {
		// No error
		return nil
	}

	// Log the operation and the error
	logger.Errorf("%s: DB error: %v", op, err)

	// Translate the DB error into a functional one
	switch {
	// Not found
	case errors.Is(err, sql.ErrNoRows):
		return ErrNotFound
	// Any other database error
	default:
		return err
	}
}
