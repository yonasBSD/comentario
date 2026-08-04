package restapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"testing"

	"github.com/gorilla/csrf"
	"gitlab.com/comentario/comentario/internal/config"
	"gitlab.com/comentario/comentario/internal/svc"
	"gitlab.com/comentario/comentario/internal/util"
)

//----------------------------------------------------------------------------------------------------------------------
// Test doubles
//----------------------------------------------------------------------------------------------------------------------

// nextMarker is the response body written by recordingHandler
const nextMarker = "NEXT-HANDLER"

// recordingHandler is an HTTP handler that records the fact and the circumstances of being called
type recordingHandler struct {
	called      bool   // Whether the handler has been called
	path        string // Path of the request URL the handler was called with
	contentType string // Value of the response Content-Type header at the moment of the call
}

func (h *recordingHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h.called = true
	h.path = r.URL.Path
	h.contentType = w.Header().Get("Content-Type")
	_, _ = w.Write([]byte(nextMarker))
}

// mockI18nService is a svc.I18nService stub that only implements the methods used by the HTTP handlers
type mockI18nService struct {
	svc.I18nService
	guessLang     string   // Language to return from GuessFrontendUserLanguage()
	frontendLangs []string // Languages considered supported frontend ones
}

func (m *mockI18nService) GuessFrontendUserLanguage(*http.Request) string {
	return m.guessLang
}

func (m *mockI18nService) IsFrontendLang(s string) bool {
	return slices.Contains(m.frontendLangs, s)
}

// mockWebSocketsService is a svc.WebSocketsService stub that only implements the methods used by the HTTP handlers
type mockWebSocketsService struct {
	svc.WebSocketsService
	addCount int   // Number of times Add() has been called
	addErr   error // Error to return from Add()
}

func (m *mockWebSocketsService) Add(http.ResponseWriter, *http.Request) error {
	m.addCount++
	return m.addErr
}

// mockServiceManager is a svc.ServiceManager stub that only implements the methods used by the HTTP handlers
type mockServiceManager struct {
	svc.ServiceManager
	i18n *mockI18nService
	ws   *mockWebSocketsService
}

func (m *mockServiceManager) I18nService() svc.I18nService {
	return m.i18n
}

func (m *mockServiceManager) WebSocketsService() svc.WebSocketsService {
	return m.ws
}

//----------------------------------------------------------------------------------------------------------------------
// Test fixtures
//----------------------------------------------------------------------------------------------------------------------

// Content of the files created by makeStaticDir()
const (
	faviconContent     = "FAVICON-DATA"
	plainContent       = "just plain text, no placeholders here"
	unknownContent     = "content of an unknown type"
	webmanifestContent = `{"start_url": "[[[.Origin]]]/", "icon": "[[[.CdnPrefix]]]/icon.png"}`
	indexContent       = `<base href="/[[[.OriginPath]]]/"><script src="[[[.CdnPrefix]]]/main.js"></script><a href="[[[.Origin]]]">`
	mainJSContent      = "console.log('main');"
	fontContent        = "FONT-DATA"
)

// setupServerConfig replaces the global server configuration with one derived from the given base/CDN URL and static
// path, restoring the original config once the test is finished. An empty static path means a new empty temp dir
func setupServerConfig(t *testing.T, baseURL, cdnURL, staticPath string) {
	t.Helper()
	orig := config.ServerConfig
	t.Cleanup(func() { config.ServerConfig = orig })

	if staticPath == "" {
		staticPath = t.TempDir()
	}
	config.ServerConfig = &config.ServerConfiguration{
		BaseURL:     baseURL,
		CDNURL:      cdnURL,
		BaseDocsURL: "https://docs.example.com/",
		StaticPath:  staticPath,
		Logging:     config.LoggingConfiguration{Level: "warning"},
	}
	if err := config.ServerConfig.Validate(); err != nil {
		t.Fatalf("failed to validate the server config: %v", err)
	}
}

// setupSecretsConfig replaces the global secrets configuration with one having a deterministic XSRF key, restoring the
// original config once the test is finished
func setupSecretsConfig(t *testing.T) {
	t.Helper()
	orig := config.SecretsConfig
	t.Cleanup(func() { config.SecretsConfig = orig })

	config.SecretsConfig = &config.SecretsConfiguration{
		XSRFSecret: "unit-test-xsrf-secret",
		// A DB dialect must be picked for the config to validate
		SQLite3: config.SQLite3Config{File: filepath.Join(t.TempDir(), "test.db")},
	}
	if err := config.SecretsConfig.Validate(); err != nil {
		t.Fatalf("failed to validate the secrets config: %v", err)
	}
}

// setupServices replaces the global service manager with a stub returning the given services, restoring the original
// manager once the test is finished
func setupServices(t *testing.T, i18n *mockI18nService, ws *mockWebSocketsService) {
	t.Helper()
	orig := svc.Services
	t.Cleanup(func() { svc.Services = orig })
	svc.Services = &mockServiceManager{i18n: i18n, ws: ws}
}

// makeStaticDir creates a temp directory filled with static content and returns its path
func makeStaticDir(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	write := func(p, content string) {
		full := filepath.Join(dir, filepath.FromSlash(p))
		if err := os.MkdirAll(filepath.Dir(full), 0o755); err != nil {
			t.Fatalf("failed to create a directory for %q: %v", p, err)
		}
		if err := os.WriteFile(full, []byte(content), 0o644); err != nil {
			t.Fatalf("failed to write %q: %v", p, err)
		}
	}
	write("favicon.ico", faviconContent)
	write("site.webmanifest", webmanifestContent)
	write("plain.txt", plainContent)
	write("data.zzunknown", unknownContent)
	write("en/index.html", indexContent)
	write("en/main.js", mainJSContent)
	write("en/fonts/font.woff", fontContent)
	return dir
}

// cookieByName returns the cookie with the given name from the recorded response, or nil if there's none
func cookieByName(rec *httptest.ResponseRecorder, name string) *http.Cookie {
	for _, c := range rec.Result().Cookies() {
		if c.Name == name {
			return c
		}
	}
	return nil
}

// decodeError parses the recorded response body as an exmodels.Error payload
func decodeError(t *testing.T, rec *httptest.ResponseRecorder) (id, message, details string) {
	t.Helper()
	var e struct {
		ID      string `json:"id"`
		Message string `json:"message"`
		Details string `json:"details"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &e); err != nil {
		t.Fatalf("failed to parse the error response %q: %v", rec.Body.String(), err)
	}
	return e.ID, e.Message, e.Details
}

//----------------------------------------------------------------------------------------------------------------------
// notFoundBypassWriter
//----------------------------------------------------------------------------------------------------------------------

func Test_notFoundBypassWriter_WriteHeader(t *testing.T) {
	tests := []struct {
		name           string
		status         int
		wantStoredCode int
		wantPassedCode int // Status ending up in the underlying writer (200 = the recorder default, i.e. nothing written)
	}{
		{"OK             ", http.StatusOK, http.StatusOK, http.StatusOK},
		{"Moved          ", http.StatusMovedPermanently, http.StatusMovedPermanently, http.StatusMovedPermanently},
		{"Not Found      ", http.StatusNotFound, http.StatusNotFound, http.StatusOK},
		{"Internal Error ", http.StatusInternalServerError, http.StatusInternalServerError, http.StatusInternalServerError},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			w := &notFoundBypassWriter{ResponseWriter: rec}
			w.WriteHeader(tt.status)
			if w.status != tt.wantStoredCode {
				t.Errorf("notFoundBypassWriter.WriteHeader() got stored status = %v, want %v", w.status, tt.wantStoredCode)
			}
			if rec.Code != tt.wantPassedCode {
				t.Errorf("notFoundBypassWriter.WriteHeader() got passed status = %v, want %v", rec.Code, tt.wantPassedCode)
			}
		})
	}
}

func Test_notFoundBypassWriter_Write(t *testing.T) {
	const payload = "response payload"
	tests := []struct {
		name     string
		status   int // Status to write beforehand; 0 means WriteHeader() isn't called at all
		wantBody string
	}{
		{"no status  ", 0, payload},
		{"OK         ", http.StatusOK, payload},
		{"Bad Request", http.StatusBadRequest, payload},
		{"Not Found  ", http.StatusNotFound, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			w := &notFoundBypassWriter{ResponseWriter: rec}
			if tt.status != 0 {
				w.WriteHeader(tt.status)
			}

			// Whatever the status, the write must be reported as fully successful
			n, err := w.Write([]byte(payload))
			if err != nil {
				t.Errorf("notFoundBypassWriter.Write() got error = %v, want nil", err)
			}
			if n != len(payload) {
				t.Errorf("notFoundBypassWriter.Write() got n = %v, want %v", n, len(payload))
			}
			if b := rec.Body.String(); b != tt.wantBody {
				t.Errorf("notFoundBypassWriter.Write() got underlying body = %q, want %q", b, tt.wantBody)
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// corsHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_corsHandler(t *testing.T) {
	const origin = "https://embedding-site.example.org"
	tests := []struct {
		name           string
		method         string
		origin         string
		requestMethod  string // Access-Control-Request-Method header
		requestHeaders string // Access-Control-Request-Headers header
		wantNext       bool
		wantStatus     int
		wantOrigin     string // Expected Access-Control-Allow-Origin
		wantCreds      string // Expected Access-Control-Allow-Credentials
		wantMethods    string // Expected Access-Control-Allow-Methods
		wantHeaders    string // Expected Access-Control-Allow-Headers
	}{
		{"GET, no origin        ", http.MethodGet, "", "", "", true, http.StatusOK, "", "", "", ""},
		{"POST, no origin       ", http.MethodPost, "", "", "", true, http.StatusOK, "", "", "", ""},
		{"OPTIONS, no origin    ", http.MethodOptions, "", "", "", false, http.StatusOK, "", "", "", ""},
		{"GET with origin       ", http.MethodGet, origin, "", "", true, http.StatusOK, origin, "true", "", ""},
		{"POST with origin      ", http.MethodPost, origin, "", "", true, http.StatusOK, origin, "true", "", ""},
		{"preflight, no method  ", http.MethodOptions, origin, "", "", false, http.StatusBadRequest, "", "", "", ""},
		{"preflight GET         ", http.MethodOptions, origin, http.MethodGet, "", false, http.StatusOK, origin, "true", "", ""},
		{"preflight PUT         ", http.MethodOptions, origin, http.MethodPut, "", false, http.StatusOK, origin, "true", http.MethodPut, ""},
		{"preflight DELETE      ", http.MethodOptions, origin, http.MethodDelete, "", false, http.StatusOK, origin, "true", http.MethodDelete, ""},
		{"preflight PATCH       ", http.MethodOptions, origin, http.MethodPatch, "", false, http.StatusMethodNotAllowed, "", "", "", ""},
		{"preflight, headers    ", http.MethodOptions, origin, http.MethodPost, "Content-Type, " + util.HeaderXSRFToken, false, http.StatusOK, origin, "true", "", "Content-Type," + util.HeaderXSRFToken},
		{"preflight, session hdr", http.MethodOptions, origin, http.MethodPost, util.HeaderUserSession, false, http.StatusOK, origin, "true", "", util.HeaderUserSession},
		{"preflight, bad header ", http.MethodOptions, origin, http.MethodPost, "X-Unexpected", false, http.StatusForbidden, "", "", "", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			next := &recordingHandler{}
			rec := httptest.NewRecorder()
			r := httptest.NewRequest(tt.method, "http://example.com/api/embed/comments", nil)
			if tt.origin != "" {
				r.Header.Set("Origin", tt.origin)
			}
			if tt.requestMethod != "" {
				r.Header.Set("Access-Control-Request-Method", tt.requestMethod)
			}
			if tt.requestHeaders != "" {
				r.Header.Set("Access-Control-Request-Headers", tt.requestHeaders)
			}
			corsHandler(next).ServeHTTP(rec, r)

			if next.called != tt.wantNext {
				t.Errorf("corsHandler() got next called = %v, want %v", next.called, tt.wantNext)
			}
			if rec.Code != tt.wantStatus {
				t.Errorf("corsHandler() got status = %v, want %v", rec.Code, tt.wantStatus)
			}
			h := rec.Header()
			for _, x := range []struct{ name, want string }{
				{"Access-Control-Allow-Origin", tt.wantOrigin},
				{"Access-Control-Allow-Credentials", tt.wantCreds},
				{"Access-Control-Allow-Methods", tt.wantMethods},
				{"Access-Control-Allow-Headers", tt.wantHeaders},
			} {
				if got := h.Get(x.name); got != x.want {
					t.Errorf("corsHandler() got %s = %q, want %q", x.name, got, x.want)
				}
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// fallbackHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_fallbackHandler(t *testing.T) {
	tests := []struct {
		name       string
		method     string
		wantStatus int
		wantBody   string
	}{
		{"GET    ", http.MethodGet, http.StatusNotFound, "404 page not found\n"},
		{"HEAD   ", http.MethodHead, http.StatusMethodNotAllowed, "Method Not Allowed\n"},
		{"POST   ", http.MethodPost, http.StatusMethodNotAllowed, "Method Not Allowed\n"},
		{"PUT    ", http.MethodPut, http.StatusMethodNotAllowed, "Method Not Allowed\n"},
		{"DELETE ", http.MethodDelete, http.StatusMethodNotAllowed, "Method Not Allowed\n"},
		{"OPTIONS", http.MethodOptions, http.StatusMethodNotAllowed, "Method Not Allowed\n"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			fallbackHandler().ServeHTTP(rec, httptest.NewRequest(tt.method, "http://example.com/whatever", nil))
			if rec.Code != tt.wantStatus {
				t.Errorf("fallbackHandler() got status = %v, want %v", rec.Code, tt.wantStatus)
			}
			if got := rec.Body.String(); got != tt.wantBody {
				t.Errorf("fallbackHandler() got body = %q, want %q", got, tt.wantBody)
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// makeAPIHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_makeAPIHandler(t *testing.T) {
	tests := []struct {
		name        string
		baseURL     string
		swaggerUI   bool
		path        string
		wantAPI     bool   // Whether the API handler is expected to be called
		wantAPIPath string // Path the API handler is expected to receive
	}{
		{"API call                    ", "http://example.com/", false, "/api/user", true, "/api/user"},
		{"API call, deep path         ", "http://example.com/", false, "/api/domains/foo/bar", true, "/api/domains/foo/bar"},
		{"API root                    ", "http://example.com/", false, "/api/", true, "/api/"},
		{"non-API call                ", "http://example.com/", false, "/en/index.html", false, ""},
		{"root                        ", "http://example.com/", false, "/", false, ""},
		{"swagger.json, UI off        ", "http://example.com/", false, "/swagger.json", false, ""},
		{"swagger.json, UI on         ", "http://example.com/", true, "/swagger.json", true, "/swagger.json"},
		{"swagger UI, off             ", "http://example.com/", false, "/api/docs", false, ""},
		{"swagger UI, on              ", "http://example.com/", true, "/api/docs", true, "/api/docs"},
		{"swagger UI subpath, off     ", "http://example.com/", false, "/api/docs/index.html", false, ""},
		{"swagger UI subpath, on      ", "http://example.com/", true, "/api/docs/index.html", true, "/api/docs/index.html"},
		{"subpath base, API call      ", "http://example.com/sub", false, "/sub/api/user", true, "/api/user"},
		{"subpath base, off-base call ", "http://example.com/sub", false, "/other/api/user", false, ""},
		{"subpath base, unprefixed API", "http://example.com/sub", false, "/api/user", false, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setupServerConfig(t, tt.baseURL, "", "")
			config.ServerConfig.Dev.SwaggerUI = tt.swaggerUI

			api, next := &recordingHandler{}, &recordingHandler{}
			rec := httptest.NewRecorder()
			makeAPIHandler(api)(next).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "http://example.com"+tt.path, nil))

			if api.called != tt.wantAPI {
				t.Errorf("makeAPIHandler() got API handler called = %v, want %v", api.called, tt.wantAPI)
			}
			if next.called != !tt.wantAPI {
				t.Errorf("makeAPIHandler() got next handler called = %v, want %v", next.called, !tt.wantAPI)
			}
			if tt.wantAPI && api.path != tt.wantAPIPath {
				t.Errorf("makeAPIHandler() got API handler path = %q, want %q", api.path, tt.wantAPIPath)
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// redirectToLangRootHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_redirectToLangRootHandler(t *testing.T) {
	tests := []struct {
		name         string
		baseURL      string
		method       string
		url          string
		wantNext     bool
		wantStatus   int
		wantLocation string
	}{
		{"site root                ", "http://example.com/", http.MethodGet, "http://example.com/", false, http.StatusFound, "http://example.com/de/"},
		{"site root, query kept    ", "http://example.com/", http.MethodGet, "http://example.com/?foo=bar", false, http.StatusFound, "http://example.com/de/?foo=bar"},
		{"site root, user info off ", "http://example.com/", http.MethodGet, "http://joe:secret@example.com/", false, http.StatusFound, "http://example.com/de/"},
		{"incomplete lang root, en ", "http://example.com/", http.MethodGet, "http://example.com/en", false, http.StatusMovedPermanently, "http://example.com/en/"},
		{"incomplete lang root, de ", "http://example.com/", http.MethodGet, "http://example.com/de", false, http.StatusMovedPermanently, "http://example.com/de/"},
		{"unsupported lang root    ", "http://example.com/", http.MethodGet, "http://example.com/xx", true, http.StatusOK, ""},
		{"complete lang root       ", "http://example.com/", http.MethodGet, "http://example.com/en/", true, http.StatusOK, ""},
		{"other path               ", "http://example.com/", http.MethodGet, "http://example.com/api/user", true, http.StatusOK, ""},
		{"site root, POST          ", "http://example.com/", http.MethodPost, "http://example.com/", true, http.StatusOK, ""},
		{"lang root, POST          ", "http://example.com/", http.MethodPost, "http://example.com/en", true, http.StatusOK, ""},
		{"subpath base, root       ", "http://example.com/sub", http.MethodGet, "http://example.com/sub/", false, http.StatusFound, "http://example.com/sub/de/"},
		{"subpath base, lang root  ", "http://example.com/sub", http.MethodGet, "http://example.com/sub/en", false, http.StatusMovedPermanently, "http://example.com/sub/en/"},
		{"subpath base, off-base   ", "http://example.com/sub", http.MethodGet, "http://example.com/other/", true, http.StatusOK, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setupServerConfig(t, tt.baseURL, "", "")
			setupServices(t, &mockI18nService{guessLang: "de", frontendLangs: []string{"en", "de"}}, nil)

			next := &recordingHandler{}
			rec := httptest.NewRecorder()
			redirectToLangRootHandler(next).ServeHTTP(rec, httptest.NewRequest(tt.method, tt.url, nil))

			if next.called != tt.wantNext {
				t.Errorf("redirectToLangRootHandler() got next called = %v, want %v", next.called, tt.wantNext)
			}
			if rec.Code != tt.wantStatus {
				t.Errorf("redirectToLangRootHandler() got status = %v, want %v", rec.Code, tt.wantStatus)
			}
			if got := rec.Header().Get("Location"); got != tt.wantLocation {
				t.Errorf("redirectToLangRootHandler() got Location = %q, want %q", got, tt.wantLocation)
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// securityHeadersHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_securityHeadersHandler(t *testing.T) {
	next := &recordingHandler{}
	rec := httptest.NewRecorder()
	securityHeadersHandler(next).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "http://example.com/en/", nil))

	if !next.called {
		t.Error("securityHeadersHandler() didn't call the next handler")
	}
	for _, tt := range []struct{ name, want string }{
		{"Strict-Transport-Security", "max-age=31536000"},
		{"X-Content-Type-Options", "nosniff"},
		{"Referrer-Policy", "origin"},
	} {
		if got := rec.Header().Get(tt.name); got != tt.want {
			t.Errorf("securityHeadersHandler() got %s = %q, want %q", tt.name, got, tt.want)
		}
	}
}

//----------------------------------------------------------------------------------------------------------------------
// serveFileWithPlaceholders
//----------------------------------------------------------------------------------------------------------------------

func Test_serveFileWithPlaceholders(t *testing.T) {
	tests := []struct {
		name        string
		baseURL     string
		cdnURL      string
		filePath    string
		wantStatus  int
		wantBody    string
		wantCTPfx   string // Expected Content-Type prefix; not checked if empty
		checkLength bool   // Whether the Content-Length header is to be verified
	}{
		{
			name: "no placeholders", baseURL: "http://example.com/", filePath: "plain.txt",
			wantStatus: http.StatusOK, wantBody: plainContent, wantCTPfx: "text/plain", checkLength: true,
		},
		{
			name: "unknown extension", baseURL: "http://example.com/", filePath: "data.zzunknown",
			wantStatus: http.StatusOK, wantBody: unknownContent, wantCTPfx: "text/plain", checkLength: true,
		},
		{
			name: "placeholders, root base", baseURL: "http://example.com/", filePath: "en/index.html",
			wantStatus: http.StatusOK,
			wantBody:   `<base href="/"><script src="http://example.com/main.js"></script><a href="http://example.com">`,
			wantCTPfx:  "text/html", checkLength: true,
		},
		{
			name: "placeholders, subpath base", baseURL: "http://example.com/sub", filePath: "en/index.html",
			wantStatus: http.StatusOK,
			wantBody:   `<base href="/sub/"><script src="http://example.com/sub/main.js"></script><a href="http://example.com/sub">`,
			wantCTPfx:  "text/html", checkLength: true,
		},
		{
			name: "placeholders, separate CDN", baseURL: "http://example.com/", cdnURL: "https://cdn.example.com/",
			filePath: "en/index.html", wantStatus: http.StatusOK,
			wantBody:  `<base href="/"><script src="https://cdn.example.com/main.js"></script><a href="http://example.com">`,
			wantCTPfx: "text/html", checkLength: true,
		},
		{
			name: "placeholders, CDN subpath", baseURL: "http://example.com/", cdnURL: "https://cdn.example.com/assets",
			filePath: "site.webmanifest", wantStatus: http.StatusOK,
			wantBody: `{"start_url": "http://example.com/", "icon": "https://cdn.example.com/assets/icon.png"}`,
		},
		{
			name: "nonexistent file", baseURL: "http://example.com/", filePath: "no/such/file.html",
			wantStatus: http.StatusNotFound,
		},
		{
			name: "directory instead of file", baseURL: "http://example.com/", filePath: "en",
			wantStatus: http.StatusInternalServerError,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setupServerConfig(t, tt.baseURL, tt.cdnURL, makeStaticDir(t))

			rec := httptest.NewRecorder()
			serveFileWithPlaceholders(tt.filePath, rec, httptest.NewRequest(http.MethodGet, "http://example.com/whatever", nil))

			if rec.Code != tt.wantStatus {
				t.Errorf("serveFileWithPlaceholders() got status = %v, want %v", rec.Code, tt.wantStatus)
			}
			if tt.wantBody != "" {
				if got := rec.Body.String(); got != tt.wantBody {
					t.Errorf("serveFileWithPlaceholders() got body = %q, want %q", got, tt.wantBody)
				}
			}
			if tt.wantCTPfx != "" {
				if got := rec.Header().Get("Content-Type"); !strings.HasPrefix(got, tt.wantCTPfx) {
					t.Errorf("serveFileWithPlaceholders() got Content-Type = %q, want it to start with %q", got, tt.wantCTPfx)
				}
			}
			if tt.checkLength {
				if want, got := strconv.Itoa(rec.Body.Len()), rec.Header().Get("Content-Length"); got != want {
					t.Errorf("serveFileWithPlaceholders() got Content-Length = %q, want %q", got, want)
				}
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// staticHandler
//----------------------------------------------------------------------------------------------------------------------

// wantIndexContent is the expected content of en/index.html served with the base URL "http://example.com/"
const wantIndexContent = `<base href="/"><script src="http://example.com/main.js"></script><a href="http://example.com">`

func Test_staticHandler(t *testing.T) {
	setupServerConfig(t, "http://example.com/", "", makeStaticDir(t))
	setupServices(t, &mockI18nService{guessLang: "en", frontendLangs: []string{"en", "ru"}}, nil)

	// serve runs a request through the static handler and returns the recorded response and the next handler
	serve := func(method, target string) (*httptest.ResponseRecorder, *recordingHandler) {
		next := &recordingHandler{}
		rec := httptest.NewRecorder()
		staticHandler(next).ServeHTTP(rec, httptest.NewRequest(method, target, nil))
		return rec, next
	}

	// wantLangCookie verifies the language cookie is set to the given value (or absent, if the value is empty)
	wantLangCookie := func(t *testing.T, rec *httptest.ResponseRecorder, value string) {
		t.Helper()
		c := cookieByName(rec, util.CookieNameLanguage)
		switch {
		case value == "" && c != nil:
			t.Errorf("staticHandler() got an unexpected %q cookie = %q", util.CookieNameLanguage, c.Value)
		case value != "" && c == nil:
			t.Errorf("staticHandler() got no %q cookie, want one with the value %q", util.CookieNameLanguage, value)
		case value != "" && c.Value != value:
			t.Errorf("staticHandler() got %q cookie = %q, want %q", util.CookieNameLanguage, c.Value, value)
		case value != "":
			if want := int(util.LangCookieDuration.Seconds()); c.MaxAge != want {
				t.Errorf("staticHandler() got %q cookie MaxAge = %v, want %v", util.CookieNameLanguage, c.MaxAge, want)
			}
			if c.Path != "/" {
				t.Errorf("staticHandler() got %q cookie Path = %q, want \"/\"", util.CookieNameLanguage, c.Path)
			}
		}
	}

	t.Run("static file", func(t *testing.T) {
		rec, next := serve(http.MethodGet, "http://example.com/favicon.ico")
		if next.called {
			t.Error("staticHandler() called the next handler, want it not called")
		}
		if rec.Code != http.StatusOK {
			t.Errorf("staticHandler() got status = %v, want %v", rec.Code, http.StatusOK)
		}
		if got := rec.Body.String(); got != faviconContent {
			t.Errorf("staticHandler() got body = %q, want %q", got, faviconContent)
		}
		wantLangCookie(t, rec, "")
	})

	t.Run("static file with placeholders", func(t *testing.T) {
		rec, next := serve(http.MethodGet, "http://example.com/site.webmanifest")
		if next.called {
			t.Error("staticHandler() called the next handler, want it not called")
		}
		want := `{"start_url": "http://example.com/", "icon": "http://example.com/icon.png"}`
		if got := rec.Body.String(); got != want {
			t.Errorf("staticHandler() got body = %q, want %q", got, want)
		}
	})

	t.Run("missing static file", func(t *testing.T) {
		// robots.txt is a known static path, but the file doesn't exist: the request must be passed on with the
		// Content-Type left by the file server removed
		rec, next := serve(http.MethodGet, "http://example.com/robots.txt")
		if !next.called {
			t.Error("staticHandler() didn't call the next handler")
		}
		if next.contentType != "" {
			t.Errorf("staticHandler() got Content-Type = %q at the next handler, want it removed", next.contentType)
		}
		if !strings.Contains(rec.Body.String(), nextMarker) {
			t.Errorf("staticHandler() got body = %q, want it to contain %q", rec.Body.String(), nextMarker)
		}
	})

	t.Run("language root", func(t *testing.T) {
		rec, next := serve(http.MethodGet, "http://example.com/en/")
		if next.called {
			t.Error("staticHandler() called the next handler, want it not called")
		}
		if rec.Code != http.StatusOK {
			t.Errorf("staticHandler() got status = %v, want %v", rec.Code, http.StatusOK)
		}
		if got := rec.Body.String(); got != wantIndexContent {
			t.Errorf("staticHandler() got body = %q, want %q", got, wantIndexContent)
		}
		wantLangCookie(t, rec, "en")
	})

	t.Run("file under language root", func(t *testing.T) {
		rec, next := serve(http.MethodGet, "http://example.com/en/main.js")
		if next.called {
			t.Error("staticHandler() called the next handler, want it not called")
		}
		if got := rec.Body.String(); got != mainJSContent {
			t.Errorf("staticHandler() got body = %q, want %q", got, mainJSContent)
		}
		wantLangCookie(t, rec, "")
	})

	t.Run("unknown path under language root", func(t *testing.T) {
		// Client-side routing: an unknown path must fall back to the language's index.html
		rec, next := serve(http.MethodGet, "http://example.com/en/manage/domains")
		if next.called {
			t.Error("staticHandler() called the next handler, want it not called")
		}
		if rec.Code != http.StatusOK {
			t.Errorf("staticHandler() got status = %v, want %v", rec.Code, http.StatusOK)
		}
		if got := rec.Body.String(); got != wantIndexContent {
			t.Errorf("staticHandler() got body = %q, want %q", got, wantIndexContent)
		}
		wantLangCookie(t, rec, "en")
	})

	t.Run("no directory browsing under language root", func(t *testing.T) {
		rec, next := serve(http.MethodGet, "http://example.com/en/fonts/")
		if next.called {
			t.Error("staticHandler() called the next handler, want it not called")
		}
		if got := rec.Body.String(); got != wantIndexContent {
			t.Errorf("staticHandler() got body = %q, want the index content %q", got, wantIndexContent)
		}
		if strings.Contains(rec.Body.String(), "font.woff") {
			t.Errorf("staticHandler() got body = %q, want no directory listing in it", rec.Body.String())
		}
	})

	t.Run("unsupported language root", func(t *testing.T) {
		rec, next := serve(http.MethodGet, "http://example.com/de/")
		if !next.called {
			t.Error("staticHandler() didn't call the next handler")
		}
		wantLangCookie(t, rec, "")
	})

	t.Run("unrelated path", func(t *testing.T) {
		_, next := serve(http.MethodGet, "http://example.com/api/user")
		if !next.called {
			t.Error("staticHandler() didn't call the next handler")
		}
	})

	t.Run("non-GET request", func(t *testing.T) {
		for _, method := range []string{http.MethodHead, http.MethodPost, http.MethodPut, http.MethodDelete} {
			rec, next := serve(method, "http://example.com/favicon.ico")
			if !next.called {
				t.Errorf("staticHandler() didn't call the next handler on %s", method)
			}
			if strings.Contains(rec.Body.String(), faviconContent) {
				t.Errorf("staticHandler() served static content on %s, want it not served", method)
			}
		}
	})
}

func Test_staticHandler_subpathBase(t *testing.T) {
	setupServerConfig(t, "http://example.com/sub", "", makeStaticDir(t))
	setupServices(t, &mockI18nService{guessLang: "en", frontendLangs: []string{"en"}}, nil)

	tests := []struct {
		name     string
		url      string
		wantNext bool
		wantBody string
	}{
		{"static file under base", "http://example.com/sub/favicon.ico", false, faviconContent},
		{"language root under base", "http://example.com/sub/en/", false, `<base href="/sub/"><script src="http://example.com/sub/main.js"></script><a href="http://example.com/sub">`},
		{"static file off base", "http://example.com/favicon.ico", true, nextMarker},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			next := &recordingHandler{}
			rec := httptest.NewRecorder()
			staticHandler(next).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, tt.url, nil))

			if next.called != tt.wantNext {
				t.Errorf("staticHandler() got next called = %v, want %v", next.called, tt.wantNext)
			}
			if got := rec.Body.String(); got != tt.wantBody {
				t.Errorf("staticHandler() got body = %q, want %q", got, tt.wantBody)
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// webSocketsHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_webSocketsHandler(t *testing.T) {
	tests := []struct {
		name       string
		method     string
		url        string
		addErr     error
		wantAdd    int
		wantNext   bool
		wantStatus int
	}{
		{"comment subscription       ", http.MethodGet, "http://example.com/ws/comments", nil, 1, false, http.StatusOK},
		{"comment subscription, error", http.MethodGet, "http://example.com/ws/comments", errors.New("upgrade failed"), 1, false, http.StatusOK},
		{"comment subscription, POST ", http.MethodPost, "http://example.com/ws/comments", nil, 0, false, http.StatusMethodNotAllowed},
		{"comment subscription, PUT  ", http.MethodPut, "http://example.com/ws/comments", nil, 0, false, http.StatusMethodNotAllowed},
		{"unknown ws path            ", http.MethodGet, "http://example.com/ws/whatever", nil, 0, true, http.StatusOK},
		{"ws root                    ", http.MethodGet, "http://example.com/ws/", nil, 0, true, http.StatusOK},
		{"non-ws path                ", http.MethodGet, "http://example.com/api/user", nil, 0, true, http.StatusOK},
		{"non-ws path, POST          ", http.MethodPost, "http://example.com/api/user", nil, 0, true, http.StatusOK},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setupServerConfig(t, "http://example.com/", "", "")
			ws := &mockWebSocketsService{addErr: tt.addErr}
			setupServices(t, nil, ws)

			next := &recordingHandler{}
			rec := httptest.NewRecorder()
			webSocketsHandler(next).ServeHTTP(rec, httptest.NewRequest(tt.method, tt.url, nil))

			if ws.addCount != tt.wantAdd {
				t.Errorf("webSocketsHandler() got Add() call count = %v, want %v", ws.addCount, tt.wantAdd)
			}
			if next.called != tt.wantNext {
				t.Errorf("webSocketsHandler() got next called = %v, want %v", next.called, tt.wantNext)
			}
			if rec.Code != tt.wantStatus {
				t.Errorf("webSocketsHandler() got status = %v, want %v", rec.Code, tt.wantStatus)
			}
		})
	}
}

func Test_webSocketsHandler_subpathBase(t *testing.T) {
	setupServerConfig(t, "http://example.com/sub", "", "")
	ws := &mockWebSocketsService{}
	setupServices(t, nil, ws)

	next := &recordingHandler{}
	rec := httptest.NewRecorder()
	webSocketsHandler(next).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "http://example.com/sub/ws/comments", nil))

	if ws.addCount != 1 {
		t.Errorf("webSocketsHandler() got Add() call count = %v, want 1", ws.addCount)
	}
	if next.called {
		t.Error("webSocketsHandler() called the next handler, want it not called")
	}

	// The same path, but not under the base URL, must be passed on
	ws.addCount = 0
	next = &recordingHandler{}
	rec = httptest.NewRecorder()
	webSocketsHandler(next).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "http://example.com/ws/comments", nil))

	if ws.addCount != 0 {
		t.Errorf("webSocketsHandler() got Add() call count = %v, want 0", ws.addCount)
	}
	if !next.called {
		t.Error("webSocketsHandler() didn't call the next handler")
	}
}

//----------------------------------------------------------------------------------------------------------------------
// writeError
//----------------------------------------------------------------------------------------------------------------------

func Test_writeError(t *testing.T) {
	tests := []struct {
		name string
		code int
	}{
		{"Bad Request        ", http.StatusBadRequest},
		{"Forbidden          ", http.StatusForbidden},
		{"Method Not Allowed ", http.StatusMethodNotAllowed},
		{"Internal Error     ", http.StatusInternalServerError},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			writeError(rec, tt.code)
			if rec.Code != tt.code {
				t.Errorf("writeError() got status = %v, want %v", rec.Code, tt.code)
			}
			if want, got := http.StatusText(tt.code)+"\n", rec.Body.String(); got != want {
				t.Errorf("writeError() got body = %q, want %q", got, want)
			}
		})
	}
}

//----------------------------------------------------------------------------------------------------------------------
// xsrfErrorHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_xsrfErrorHandler(t *testing.T) {
	rec := httptest.NewRecorder()
	xsrfErrorHandler(rec, httptest.NewRequest(http.MethodPost, "http://example.com/api/user", nil))

	if rec.Code != http.StatusForbidden {
		t.Errorf("xsrfErrorHandler() got status = %v, want %v", rec.Code, http.StatusForbidden)
	}
	if want, got := "application/json", rec.Header().Get("Content-Type"); got != want {
		t.Errorf("xsrfErrorHandler() got Content-Type = %q, want %q", got, want)
	}

	// There's no CSRF failure reason in the request, so the error must come without details
	id, message, details := decodeError(t, rec)
	if want := "xsrf-token-invalid"; id != want {
		t.Errorf("xsrfErrorHandler() got error ID = %q, want %q", id, want)
	}
	if message == "" {
		t.Error("xsrfErrorHandler() got an empty error message")
	}
	if details != "" {
		t.Errorf("xsrfErrorHandler() got error details = %q, want none", details)
	}
}

//----------------------------------------------------------------------------------------------------------------------
// xsrfProtectHandler
//----------------------------------------------------------------------------------------------------------------------

// fetchXSRFToken runs a GET request through the XSRF protection handler and returns the XSRF token issued and the
// accompanying session cookie
func fetchXSRFToken(t *testing.T) (string, *http.Cookie) {
	t.Helper()
	var token string
	rec := httptest.NewRecorder()
	xsrfProtectHandler(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		token = csrf.Token(r)
	})).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "http://example.com/api/user", nil))

	c := cookieByName(rec, util.CookieNameXSRFSession)
	if c == nil {
		t.Fatalf("no %q cookie in the response", util.CookieNameXSRFSession)
	}
	if token == "" {
		t.Fatal("no XSRF token issued")
	}
	return token, c
}

func Test_xsrfProtectHandler(t *testing.T) {
	setupServerConfig(t, "http://example.com/", "", "")
	setupSecretsConfig(t)
	token, sessCookie := fetchXSRFToken(t)

	tests := []struct {
		name        string
		method      string
		url         string
		origin      string
		token       string // Value for the XSRF token header; not sent if empty
		withCookie  bool   // Whether to send the XSRF session cookie
		wantNext    bool
		wantStatus  int
		wantDetails string // Expected error details; not checked if empty
	}{
		{
			name: "safe static resource", method: http.MethodGet, url: "http://example.com/comentario.js",
			wantNext: true, wantStatus: http.StatusOK,
		},
		{
			name: "safe embed API call", method: http.MethodPost, url: "http://example.com/api/embed/comments",
			wantNext: true, wantStatus: http.StatusOK,
		},
		{
			name: "safe Apple callback", method: http.MethodPost, url: "http://example.com/api/oauth/apple/callback",
			wantNext: true, wantStatus: http.StatusOK,
		},
		{
			name: "unsafe path, GET", method: http.MethodGet, url: "http://example.com/api/user",
			wantNext: true, wantStatus: http.StatusOK,
		},
		{
			name: "unsafe path, POST, valid token", method: http.MethodPost, url: "http://example.com/api/user",
			origin: "http://example.com", token: token, withCookie: true, wantNext: true, wantStatus: http.StatusOK,
		},
		{
			name: "unsafe path, POST, no token", method: http.MethodPost, url: "http://example.com/api/user",
			origin: "http://example.com", withCookie: true,
			wantStatus: http.StatusForbidden, wantDetails: csrf.ErrNoToken.Error(),
		},
		{
			name: "unsafe path, POST, bad token", method: http.MethodPost, url: "http://example.com/api/user",
			origin: "http://example.com", token: "not-a-valid-token", withCookie: true,
			wantStatus: http.StatusForbidden, wantDetails: csrf.ErrBadToken.Error(),
		},
		{
			name: "unsafe path, POST, foreign origin", method: http.MethodPost, url: "http://example.com/api/user",
			origin: "http://evil.example.org", token: token, withCookie: true,
			wantStatus: http.StatusForbidden, wantDetails: csrf.ErrBadOrigin.Error(),
		},
		{
			name: "unsafe path, POST, no origin nor referer", method: http.MethodPost, url: "http://example.com/api/user",
			token: token, withCookie: true,
			wantStatus: http.StatusForbidden, wantDetails: csrf.ErrNoReferer.Error(),
		},
		{
			name: "static resource, POST", method: http.MethodPost, url: "http://example.com/comentario.js",
			origin: "http://example.com", withCookie: true,
			wantStatus: http.StatusForbidden, wantDetails: csrf.ErrNoToken.Error(),
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			next := &recordingHandler{}
			rec := httptest.NewRecorder()
			r := httptest.NewRequest(tt.method, tt.url, nil)
			if tt.origin != "" {
				r.Header.Set("Origin", tt.origin)
			}
			if tt.token != "" {
				r.Header.Set(util.HeaderXSRFToken, tt.token)
			}
			if tt.withCookie {
				r.AddCookie(sessCookie)
			}
			xsrfProtectHandler(next).ServeHTTP(rec, r)

			if next.called != tt.wantNext {
				t.Errorf("xsrfProtectHandler() got next called = %v, want %v", next.called, tt.wantNext)
			}
			if rec.Code != tt.wantStatus {
				t.Errorf("xsrfProtectHandler() got status = %v, want %v (body: %s)", rec.Code, tt.wantStatus, rec.Body)
			}

			// On a failure, an XSRF error payload with the failure reason must be returned
			if tt.wantStatus == http.StatusForbidden {
				id, _, details := decodeError(t, rec)
				if want := "xsrf-token-invalid"; id != want {
					t.Errorf("xsrfProtectHandler() got error ID = %q, want %q", id, want)
				}
				if tt.wantDetails != "" && details != tt.wantDetails {
					t.Errorf("xsrfProtectHandler() got error details = %q, want %q", details, tt.wantDetails)
				}
			}
		})
	}
}

func Test_xsrfProtectHandler_sessionCookie(t *testing.T) {
	setupServerConfig(t, "http://example.com/", "", "")
	setupSecretsConfig(t)

	next := &recordingHandler{}
	rec := httptest.NewRecorder()
	xsrfProtectHandler(next).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "http://example.com/api/user", nil))

	c := cookieByName(rec, util.CookieNameXSRFSession)
	if c == nil {
		t.Fatalf("xsrfProtectHandler() didn't set the %q cookie", util.CookieNameXSRFSession)
	}
	if c.Path != "/" {
		t.Errorf("xsrfProtectHandler() got %q cookie Path = %q, want \"/\"", util.CookieNameXSRFSession, c.Path)
	}
	if !c.HttpOnly {
		t.Errorf("xsrfProtectHandler() got %q cookie HttpOnly = false, want true", util.CookieNameXSRFSession)
	}
	// The base URL is a plain HTTP one, so the cookie mustn't be marked secure
	if c.Secure {
		t.Errorf("xsrfProtectHandler() got %q cookie Secure = true, want false", util.CookieNameXSRFSession)
	}
}

//----------------------------------------------------------------------------------------------------------------------
// xsrfCookieHandler
//----------------------------------------------------------------------------------------------------------------------

func Test_xsrfCookieHandler(t *testing.T) {
	setupServerConfig(t, "http://example.com/", "", "")
	setupSecretsConfig(t)
	token, sessCookie := fetchXSRFToken(t)

	tests := []struct {
		name       string
		method     string
		url        string
		origin     string
		token      string
		withCookie bool // Whether to send the XSRF session cookie
		wantCookie bool // Whether the XSRF token cookie is expected in the response
	}{
		{
			name: "XSRF-safe static resource", method: http.MethodGet, url: "http://example.com/comentario.js",
		},
		{
			name: "XSRF-safe embed API call", method: http.MethodPost, url: "http://example.com/api/embed/comments",
		},
		{
			name: "no session cookie", method: http.MethodGet, url: "http://example.com/api/config",
			wantCookie: true,
		},
		{
			name: "session cookie, auth status", method: http.MethodGet, url: "http://example.com/api/user",
			withCookie: true, wantCookie: true,
		},
		{
			name: "session cookie, other path", method: http.MethodGet, url: "http://example.com/api/config",
			withCookie: true,
		},
		{
			name: "session cookie, auth status, POST", method: http.MethodPost, url: "http://example.com/api/user",
			origin: "http://example.com", token: token, withCookie: true, wantCookie: true,
		},
		{
			name: "session cookie, other path, POST", method: http.MethodPost, url: "http://example.com/api/config",
			origin: "http://example.com", token: token, withCookie: true,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			next := &recordingHandler{}
			rec := httptest.NewRecorder()
			r := httptest.NewRequest(tt.method, tt.url, nil)
			if tt.origin != "" {
				r.Header.Set("Origin", tt.origin)
			}
			if tt.token != "" {
				r.Header.Set(util.HeaderXSRFToken, tt.token)
			}
			if tt.withCookie {
				r.AddCookie(sessCookie)
			}

			// Chain the handlers the same way the server does: the cookie handler needs the XSRF context provided by
			// the protection handler
			xsrfProtectHandler(xsrfCookieHandler(next)).ServeHTTP(rec, r)

			if !next.called {
				t.Fatalf("xsrfCookieHandler() didn't call the next handler (status %v, body: %s)", rec.Code, rec.Body)
			}

			c := cookieByName(rec, util.CookieNameXSRFToken)
			if !tt.wantCookie {
				if c != nil {
					t.Errorf("xsrfCookieHandler() got an unexpected %q cookie = %q", util.CookieNameXSRFToken, c.Value)
				}
				return
			}
			if c == nil {
				t.Fatalf("xsrfCookieHandler() didn't set the %q cookie", util.CookieNameXSRFToken)
			}
			if c.Value == "" {
				t.Errorf("xsrfCookieHandler() got an empty %q cookie value", util.CookieNameXSRFToken)
			}
			if c.Path != "/" {
				t.Errorf("xsrfCookieHandler() got %q cookie Path = %q, want \"/\"", util.CookieNameXSRFToken, c.Path)
			}
			if want := int(util.UserSessionDuration.Seconds()); c.MaxAge != want {
				t.Errorf("xsrfCookieHandler() got %q cookie MaxAge = %v, want %v", util.CookieNameXSRFToken, c.MaxAge, want)
			}
			// The cookie is read by the frontend script, so it mustn't be HTTP-only; the base URL is a plain HTTP one,
			// so it mustn't be secure either
			if c.HttpOnly {
				t.Errorf("xsrfCookieHandler() got %q cookie HttpOnly = true, want false", util.CookieNameXSRFToken)
			}
			if c.Secure {
				t.Errorf("xsrfCookieHandler() got %q cookie Secure = true, want false", util.CookieNameXSRFToken)
			}
		})
	}
}

func Test_xsrfCookieHandler_secureCookie(t *testing.T) {
	// With an HTTPS base URL the XSRF token cookie must be marked secure
	setupServerConfig(t, "https://example.com/", "", "")
	setupSecretsConfig(t)

	next := &recordingHandler{}
	rec := httptest.NewRecorder()
	xsrfProtectHandler(xsrfCookieHandler(next)).ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "https://example.com/api/user", nil))

	c := cookieByName(rec, util.CookieNameXSRFToken)
	if c == nil {
		t.Fatalf("xsrfCookieHandler() didn't set the %q cookie", util.CookieNameXSRFToken)
	}
	if !c.Secure {
		t.Errorf("xsrfCookieHandler() got %q cookie Secure = false, want true", util.CookieNameXSRFToken)
	}
}
