package config

import (
	"fmt"
	"net/http"
	"net/url"
	"testing"

	"gitlab.com/comentario/comentario/internal/util"
)

func mustParseURL(s string) *url.URL {
	if u, err := url.Parse(s); err != nil {
		panic(err)
	} else {
		return u
	}
}

func TestServerConfiguration_PathOfBaseURL(t *testing.T) {
	tests := []struct {
		name     string
		baseURL  string
		path     string
		wantOK   bool
		wantPath string
	}{
		{"domain root, empty        ", "http://api.test/", "", false, ""},
		{"domain root, root         ", "http://api.test/", "/", true, ""},
		{"subpath, empty            ", "http://api.test/some/path", "", false, ""},
		{"subpath, root             ", "http://api.test/some/path", "/", false, ""},
		{"subpath, same path, with /", "http://api.test/some/path", "/some/path", true, ""},
		{"subpath, same path, no /  ", "http://api.test/some/path", "some/path", false, ""},
		{"subpath, deep path, with /", "http://api.test/some/path", "/some/path/subpath", true, "subpath"},
		{"subpath, deep path, no /  ", "http://api.test/some/path", "some/path/subpath", false, ""},
	}
	for _, tt := range tests {
		sc := ServerConfiguration{parsedBaseURL: mustParseURL(tt.baseURL)}
		t.Run(tt.name, func(t *testing.T) {
			gotOK, gotPath := sc.PathOfBaseURL(tt.path)
			if gotOK != tt.wantOK {
				t.Errorf("PathOfBaseURL() got OK = %v, want %v", gotOK, tt.wantOK)
			}
			if gotPath != tt.wantPath {
				t.Errorf("PathOfBaseURL() got path = %v, want %v", gotPath, tt.wantPath)
			}
		})
	}
}

func TestServerConfiguration_URLFor(t *testing.T) {
	tests := []struct {
		name        string
		base        string
		path        string
		queryParams map[string]string
		want        string
	}{
		{"Root, no params ", "http://ace.of.base:1234", "", nil, "http://ace.of.base:1234/"},
		{"Root with params", "http://basics/", "", map[string]string{"foo": "bar"}, "http://basics/?foo=bar"},
		{"Path, no params ", "https://microsoft.qq:14/", "user/must/suffer", nil, "https://microsoft.qq:14/user/must/suffer"},
		{"Path with params", "https://yellow/submarine", "strawberry/fields", map[string]string{"baz": "   "}, "https://yellow/submarine/strawberry/fields?baz=+++"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sc := ServerConfiguration{parsedBaseURL: mustParseURL(tt.base)}
			if got := sc.URLFor(tt.path, tt.queryParams); got != tt.want {
				t.Errorf("URLFor() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestServerConfiguration_URLForAPI(t *testing.T) {
	tests := []struct {
		name        string
		base        string
		path        string
		queryParams map[string]string
		want        string
	}{
		{"Root, no params ", "http://ace.of.base:1234", "", nil, "http://ace.of.base:1234/api/"},
		{"Root with params", "http://basics/", "", map[string]string{"foo": "bar"}, "http://basics/api/?foo=bar"},
		{"Path, no params ", "https://microsoft.qq:14/", "user/must/suffer", nil, "https://microsoft.qq:14/api/user/must/suffer"},
		{"Path with params", "https://yellow/submarine", "strawberry/fields", map[string]string{"baz": "   "}, "https://yellow/submarine/api/strawberry/fields?baz=+++"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sc := ServerConfiguration{parsedBaseURL: mustParseURL(tt.base)}
			if got := sc.URLForAPI(tt.path, tt.queryParams); got != tt.want {
				t.Errorf("URLForAPI() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestIsXSRFSafe(t *testing.T) {
	base := "http://foo.bar"
	tests := []struct {
		reqMethod string
		reqPath   string
		want      bool
	}{
		// Static resources are not exempt: safe methods are allowed by the cross-origin protection itself
		{"GET", "/comentario.js", false},
		{"GET", "/cc/comentario.js", false},
		{"GET", "/cc/site.webmanifest", false},
		{"GET", "/cc/favicon.ico", false},
		{"POST", "/cc/comentario.js", false},
		// Unknown paths
		{"GET", "/baz", false},
		{"GET", "/cc/baz", false},
		// XSRF-safe paths, not under base URL
		{"GET", "/api/embed/", false},
		{"POST", "/api/embed/", false},
		{"POST", "/api/oauth/apple/callback", false},
		// XSRF-safe paths, under base URL
		{"GET", "/cc/api/embed/", true},
		{"POST", "/cc/api/embed/", true},
		{"PUT", "/cc/api/embed/foo/42", true},
		{"POST", "/cc/api/oauth/apple/callback", true},
		// Paths only sharing a prefix with a safe one
		{"POST", "/cc/api/embedded", false},
		{"POST", "/cc/api/oauth/apple/token", false},
	}
	ServerConfig = &ServerConfiguration{parsedBaseURL: mustParseURL(base + "/cc")}
	for _, tt := range tests {
		t.Run(fmt.Sprintf("%s %s", tt.reqMethod, tt.reqPath), func(t *testing.T) {
			r := &http.Request{Method: tt.reqMethod, URL: mustParseURL(base + tt.reqPath)}
			if got := IsXSRFSafe(r); got != tt.want {
				t.Errorf("IsXSRFSafe() = %v, want %v", got, tt.want)
			}
		})
	}
}

type stubMailer struct{}

func (m *stubMailer) Operational() bool                                            { return false }
func (m *stubMailer) Mail(string, string, string, string, map[string][]byte) error { return nil }

func Test_configureMailer(t *testing.T) {
	tests := []struct {
		name         string
		cfg          *SMTPServerConfig
		wantMailerOp bool
	}{
		{"no SMTP config", &SMTPServerConfig{}, false},
		{"complete SMTP ", &SMTPServerConfig{Host: "mail.host.com", Port: 587, User: "username", Pass: "password", Encryption: SMTPEncryptionDefault}, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Init configs
			util.TheMailer = &stubMailer{}
			SecretsConfig.SMTPServer = *tt.cfg
			configureMailer()
			if mo := util.TheMailer.Operational(); mo != tt.wantMailerOp {
				t.Errorf("TheMailer.Operational = %v, wanted %v", mo, tt.wantMailerOp)
			}
		})
	}
}
