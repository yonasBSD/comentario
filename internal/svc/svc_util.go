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
	ErrNotFound = displayableError{error: errors.New("Object not found"), id: "not-found", statusCode: http.StatusNotFound}
)

// displayableError implements intf.DisplayableError
type displayableError struct {
	error
	id         string
	statusCode int
}

func (e *displayableError) ID() string {
	return e.id
}

func (e *displayableError) StatusCode() int {
	return e.statusCode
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
