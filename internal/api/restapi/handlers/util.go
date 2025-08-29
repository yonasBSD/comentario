package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"github.com/go-openapi/runtime"
	"github.com/go-openapi/runtime/middleware"
	"github.com/go-openapi/strfmt"
	"github.com/go-openapi/strfmt/conv"
	"github.com/google/uuid"
	"github.com/op/go-logging"
	"gitlab.com/comentario/comentario/internal/api/exmodels"
	"gitlab.com/comentario/comentario/internal/config"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/util"
)

// logger represents a package-wide logger instance
var logger = logging.MustGetLogger("handlers")

// closeParentWindowResponse returns a responder that renders an HTML script closing the parent window
func closeParentWindowResponse() middleware.Responder {
	return NewHTMLResponder(http.StatusOK, "<html><script>window.parent.close();</script></html>")
}

// postNonInteractiveLoginResponse returns a responder that renders an HTML script posting an SSO login response to the
// parent window. If errMessage == "", it's success response, otherwise an error
func postNonInteractiveLoginResponse(errMessage string) middleware.Responder {
	// Prepare a response message payload
	ssoResponse := struct {
		Type    string `json:"type"`
		Success bool   `json:"success"`
		Error   string `json:"error,omitempty"`
	}{
		Type:    "auth.sso.result",
		Success: errMessage == "",
		Error:   errMessage,
	}

	// Marshal the response object into a string
	b, err := json.Marshal(ssoResponse)
	if err != nil {
		b = []byte(`{"success":"false","error":"JSON marshalling failed"}`)
	}

	// Send the response as a script wrapped in HTML
	return NewHTMLResponder(
		http.StatusOK,
		fmt.Sprintf("<html><script>window.parent.postMessage(%s, '*');</script></html>", b))
}

//----------------------------------------------------------------------------------------------------------------------

// HTMLResponder is an implementation of middleware.Responder that serves out a static piece of HTML
type HTMLResponder struct {
	code int
	html string
}

// NewHTMLResponder creates HTMLResponder with default headers values
func NewHTMLResponder(code int, html string) *HTMLResponder {
	return &HTMLResponder{
		code: code,
		html: html,
	}
}

// WriteResponse to the client
func (r *HTMLResponder) WriteResponse(w http.ResponseWriter, _ runtime.Producer) {
	w.WriteHeader(r.code)
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = w.Write([]byte(r.html))
}

// ----------------------------------------------------------------------------------------------------------------------

// CookieResponder is an implementation of middleware.Responder that wraps another responder and sets the provided
// cookies before handing over to it
type CookieResponder struct {
	responder middleware.Responder
	cookies   map[string]*http.Cookie
}

// NewCookieResponder instantiates a new CookieResponder
func NewCookieResponder(responder middleware.Responder) *CookieResponder {
	return &CookieResponder{
		responder: responder,
		cookies:   make(map[string]*http.Cookie),
	}
}

func (r *CookieResponder) WriteResponse(rw http.ResponseWriter, p runtime.Producer) {
	// Add cookies to the response
	for _, c := range r.cookies {
		http.SetCookie(rw, c)
	}
	// Hand over to the original responder
	r.responder.WriteResponse(rw, p)
}

// WithCookie adds a new cookie to the response
func (r *CookieResponder) WithCookie(name, value, path string, maxAge time.Duration, httpOnly bool, sameSite http.SameSite) *CookieResponder {
	r.cookies[name] = &http.Cookie{
		Name:     name,
		Value:    value,
		Path:     path,
		MaxAge:   int(maxAge.Seconds()),
		Secure:   config.ServerConfig.UseHTTPS(),
		HttpOnly: httpOnly,
		SameSite: sameSite,
	}
	return r
}

// WithoutCookie removes a cookie in the response by submitting a "pre-expired" cookie
func (r *CookieResponder) WithoutCookie(name, path string) *CookieResponder {
	r.cookies[name] = &http.Cookie{
		Name:   name,
		Path:   path,
		MaxAge: -1,
		// Allow sending it cross-origin, but only via HTTPS as only a secure cookie can use SameSite=None
		SameSite: util.If(config.ServerConfig.UseHTTPS(), http.SameSiteNoneMode, http.SameSiteLaxMode),
	}
	return r
}

// parseUUID parses a strfmt.UUID and returns a *uuid.UUID or an error responder
func parseUUID(sid strfmt.UUID) (*uuid.UUID, *exmodels.Error) {
	u, err := data.DecodeUUID(sid)
	if err != nil {
		return nil, exmodels.ErrorInvalidUUID.WithDetails(string(sid))
	}
	return u, nil
}

// parseUUIDPtr parses a nillable *strfmt.UUID and returns a (nillable) *uuid.UUID or an error
func parseUUIDPtr(pid *strfmt.UUID) (*uuid.UUID, *exmodels.Error) {
	u, err := data.DecodeUUIDPtr(pid)
	if err != nil {
		return nil, exmodels.ErrorInvalidUUID.WithDetails(string(conv.UUIDValue(pid)))
	}
	return u, nil
}

// newError logs the provided error and returns an Error made from it
func newError(err error) *exmodels.Error {
	if err == nil {
		panic("newError(): err cannot be nil")
	}
	logger.Errorf("Error response: %v", err)
	return exmodels.ErrorFrom(err)
}
