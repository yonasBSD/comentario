package config

import (
	"embed"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/go-openapi/runtime/flagext"
	"github.com/jessevdk/go-flags"
	"github.com/op/go-logging"
	"gitlab.com/comentario/comentario/internal/util"
	"gopkg.in/yaml.v3"
)

// Validatable allows to validate the given instance
type Validatable interface {
	Validate() error
}

// DBConfiguration stores database configuration
type DBConfiguration struct {
	MigrationPath      string `long:"migration-path" yaml:"migrationPath" description:"Path to DB migration files"      env:"MIGRATION_PATH" default:"./db"`
	MaxIdleConnections int    `long:"max-idle-conns" yaml:"maxIdleConns"  description:"Max. number of idle connections" env:"MAX_IDLE_CONNS" default:"10"`
	Debug              bool   `long:"debug"          yaml:"debug"         description:"Enable database debug logging"`
}

// Validate the configuration
func (c *DBConfiguration) Validate() error {
	if err := util.DirExists(c.MigrationPath); err != nil {
		return fmt.Errorf("DB migration directory %q: %w", c.MigrationPath, err)
	}
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// StatsConfiguration stores statistics configuration
type StatsConfiguration struct {
	DisablePageViews bool   `long:"disable-page-views" yaml:"disablePageViews" description:"Disable page view statistics gathering and reporting" env:"DISABLE_PAGE_VIEWS"`
	MaxDays          uint64 `long:"max-days"           yaml:"maxDays"          description:"Statistics retention and reporting period, in days"   env:"MAX_DAYS" default:"30"`
}

// Validate the configuration
func (c *StatsConfiguration) Validate() error {
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// LiveUpdateConfiguration stores configuration of the Live update
type LiveUpdateConfiguration struct {
	Disable    bool  `long:"disable"     yaml:"disable"    description:"Disable live updates via WebSockets" env:"NO_LIVE_UPDATE"`
	MaxClients int64 `long:"max-clients" yaml:"maxClients" description:"Maximum number of WebSocket clients" env:"WS_MAX_CLIENTS" default:"10000"`
}

// Validate the configuration
func (c *LiveUpdateConfiguration) Validate() error {
	if c.MaxClients < 0 {
		return fmt.Errorf("stats.maxClients cannot be negative (%d provided)", c.MaxClients)
	}
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// DevConfiguration stores development configuration
type DevConfiguration struct {
	DisableXSRF bool `long:"disable-xsrf" yaml:"disableXSRF" description:"Disable XSRF protection"`
	SwaggerUI   bool `long:"swagger-ui"   yaml:"swaggerUI"   description:"Enable Swagger UI at /api/docs"`
	E2e         bool `long:"e2e"          yaml:"e2e"         description:"Run server in end-2-end testing mode"`
}

// Validate the configuration
func (c *DevConfiguration) Validate() error {
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// ServerConfiguration stores Comentario server configuration
type ServerConfiguration struct {
	// Flags
	ConfigFile        string           `short:"c" long:"config"     yaml:"-"                 description:"Path to YAML configuration file"`
	SecretsFile       string           `long:"secrets"              yaml:"secrets"           description:"Path to YAML file with secrets"                         env:"SECRETS_FILE"         default:"secrets.yaml"`
	Verbose           []bool           `short:"v" long:"verbose"    yaml:"verbose"           description:"Verbose logging (-vv for debug)"`
	NoLogColours      bool             `long:"no-color"             yaml:"noColor"           description:"Disable log colouring"                                  env:"NO_COLOR"`
	BaseURL           string           `long:"base-url"             yaml:"baseUrl"           description:"Server's own base URL"                                  env:"BASE_URL"             default:"http://localhost:8080"`
	BaseDocsURL       string           `long:"base-docs-url"        yaml:"baseDocsUrl"       description:"Base documentation URL"                                 env:"BASE_DOCS_URL"        default:"https://docs.comentario.app"`
	TermsOfServiceURL string           `long:"tos-url"              yaml:"tosUrl"            description:"URL of the Terms of Service page"                       env:"TOS_URL"`
	PrivacyPolicyURL  string           `long:"privacy-policy-url"   yaml:"privacyPolicyUrl"  description:"URL of the Privacy Policy page"                         env:"PRIVACY_POLICY_URL"`
	CDNURL            string           `long:"cdn-url"              yaml:"cdnUrl"            description:"Static file CDN URL (default: base URL)"                env:"CDN_URL"`
	PluginPath        string           `long:"plugin-path"          yaml:"pluginPath"        description:"Path to plugins"                                        env:"PLUGIN_PATH"`
	StaticPath        string           `long:"static-path"          yaml:"staticPath"        description:"Path to static files"                                   env:"STATIC_PATH"          default:"./frontend"`
	TemplatePath      string           `long:"template-path"        yaml:"templatePath"      description:"Path to template files"                                 env:"TEMPLATE_PATH"        default:"./templates"`
	Superuser         string           `long:"superuser"            yaml:"superuser"         description:"ID or email of user to be made superuser"               env:"SUPERUSER"`
	LogFullIPs        bool             `long:"log-full-ips"         yaml:"logFullIPs"        description:"Log IP addresses in full"                               env:"LOG_FULL_IPS"`
	HomeContentURL    string           `long:"home-content-url"     yaml:"homeContentUrl"    description:"URL of a HTML page to display on homepage"              env:"HOME_CONTENT_URL"`
	GitLabURL         string           `long:"gitlab-url"           yaml:"gitlabUrl"         description:"Custom GitLab URL for authentication"                   env:"GITLAB_URL"`
	MaxImportFileSize flagext.ByteSize `long:"max-import-file-size" yaml:"maxImportFileSize" description:"Max. import file size"                                  env:"MAX_IMPORT_FILE_SIZE" default:"10MiB"`
	// Option groups
	DB         DBConfiguration         `group:"Database Options"    namespace:"db"    env-namespace:"DB"`
	Stats      StatsConfiguration      `group:"Statistics Options"  namespace:"stats" env-namespace:"STATS"`
	LiveUpdate LiveUpdateConfiguration `group:"LiveUpdate Options"  namespace:"liveUpdate"`
	Dev        DevConfiguration        `group:"Development Options" namespace:"dev"`

	parsedBaseURL *url.URL // The parsed base URL
	parsedCDNURL  *url.URL // The parsed CDN URL
	useHTTPS      bool     // Whether the base URL is an HTTPS one
}

var (
	logger       = logging.MustGetLogger("config") // Package-wide logger instance
	ServerConfig = &ServerConfiguration{}          // Server configuration derived from the command-line switches and environment vars
	I18nFS       *embed.FS                         // Embedded translations linked to during bootstrapping
)

// ParsedBaseURL returns the parsed base URL
func (sc *ServerConfiguration) ParsedBaseURL() *url.URL {
	return sc.parsedBaseURL
}

// ParsedCDNURL returns the parsed CDN URL
func (sc *ServerConfiguration) ParsedCDNURL() *url.URL {
	return sc.parsedCDNURL
}

// PathOfBaseURL returns whether the given path is under the Base URL's path, and the path part relative to the base
// path (omitting the leading '/', if any)
func (sc *ServerConfiguration) PathOfBaseURL(path string) (bool, string) {
	if strings.HasPrefix(path, sc.parsedBaseURL.Path) {
		return true, strings.TrimPrefix(path[len(sc.parsedBaseURL.Path):], "/")
	}
	return false, ""
}

// URLFor returns the complete absolute URL for the given path, with optional query params
func (sc *ServerConfiguration) URLFor(path string, queryParams map[string]string) string {
	if path == "" {
		path = "/"
	}
	u := sc.parsedBaseURL.JoinPath(path)
	if queryParams != nil {
		q := url.Values{}
		for k, v := range queryParams {
			q.Set(k, v)
		}
		u.RawQuery = q.Encode()
	}
	return u.String()
}

// URLForAPI returns the complete absolute URL for the given API path, with optional query params
func (sc *ServerConfiguration) URLForAPI(path string, queryParams map[string]string) string {
	return sc.URLFor(util.APIPath+strings.TrimPrefix(path, "/"), queryParams)
}

// UseHTTPS returns whether the base URL is an HTTPS one
func (sc *ServerConfiguration) UseHTTPS() bool {
	return sc.useHTTPS
}

// Validate the configuration
func (sc *ServerConfiguration) Validate() error {
	// Parse the base URL
	var err error
	if sc.parsedBaseURL, err = util.ParseAbsoluteURL(sc.BaseURL, true, true); err != nil {
		return fmt.Errorf("invalid Base URL: %w", err)
	}
	sc.useHTTPS = sc.parsedBaseURL.Scheme == "https"

	// Validate the base docs URL
	if !util.IsValidURL(sc.BaseDocsURL, true) {
		return fmt.Errorf("invalid Base Docs URL: %q", sc.BaseDocsURL)
	}

	// Process ToS URL
	if sc.TermsOfServiceURL == "" {
		sc.TermsOfServiceURL = strings.TrimSuffix(sc.BaseDocsURL, "/") + "/en/legal/tos/"
	} else if !util.IsValidURL(sc.TermsOfServiceURL, true) {
		return fmt.Errorf("invalid Terms of Service page URL: %q", sc.TermsOfServiceURL)
	}

	// Process Privacy Policy URL
	if sc.PrivacyPolicyURL == "" {
		sc.PrivacyPolicyURL = strings.TrimSuffix(sc.BaseDocsURL, "/") + "/en/legal/privacy/"
	} else if !util.IsValidURL(sc.PrivacyPolicyURL, true) {
		return fmt.Errorf("invalid Privacy Policy page URL: %q", sc.PrivacyPolicyURL)
	}

	// Check the CDN URL: if it's empty, use the base URL instead
	if sc.CDNURL == "" {
		sc.parsedCDNURL = sc.parsedBaseURL

	} else if sc.parsedCDNURL, err = util.ParseAbsoluteURL(sc.CDNURL, true, true); err != nil {
		return fmt.Errorf("invalid CDN URL: %w", err)
	}

	// Check paths
	if sc.PluginPath != "" {
		if err := util.DirExists(sc.PluginPath); err != nil {
			return fmt.Errorf("plugin files directory %q: %w", sc.PluginPath, err)
		}
	}
	if err := util.DirExists(sc.StaticPath); err != nil {
		return fmt.Errorf("static files directory %q: %w", sc.StaticPath, err)
	}
	if err := util.DirExists(sc.TemplatePath); err != nil {
		return fmt.Errorf("template files directory %q: %w", sc.TemplatePath, err)
	}

	// Validate nested configs
	return validate(&sc.DB, &sc.Stats, &sc.LiveUpdate, &sc.Dev)
}

//----------------------------------------------------------------------------------------------------------------------

// IsXSRFSafe returns whether the given request is "XSRF-safe"
func IsXSRFSafe(r *http.Request) bool {
	// Only handle requests mapping to a path under the base
	if ok, p := ServerConfig.PathOfBaseURL(r.URL.Path); ok {
		// Safe if it's a GET/HEAD/OPTIONS <static resource>
		if r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions {
			if _, static := util.UIStaticPaths[p]; static {
				return true
			}
		}

		// Safe if it's a known "safe path"
		return util.XSRFSafePaths.Has(p)
	}

	// (Potentially) not safe
	return false
}

// Load all configurations (server, secrets, OAuth etc.) from the available sources: CLI options, environment, YAML files
func Load(serverCfg any) error {
	parser := flags.NewParser(serverCfg, flags.Default)
	parser.ShortDescription = util.ApplicationName

	// Append additional configuration option groups
	if _, err := parser.AddGroup("Comentario Options", "", ServerConfig); err != nil {
		logger.Fatal(err)
	}

	// Parse the command line
	if _, err := parser.Parse(); err != nil {
		code := 1
		var fe *flags.Error
		if errors.As(err, &fe) {
			// If a help option was specified
			if errors.Is(fe.Type, flags.ErrHelp) {
				code = 0
			}
		}
		os.Exit(code)
	}

	// Load the YAML config file, if any
	if fn := ServerConfig.ConfigFile; fn != "" {
		if err := unmarshalFile(fn, ServerConfig); err != nil {
			return fmt.Errorf("failed to load configuration file %q: %w", fn, err)
		}
	}

	// Load secrets
	if err := unmarshalFile(ServerConfig.SecretsFile, SecretsConfig); err != nil {
		return err
	}

	// Configure logging
	setupLogging()

	// Validate all configs
	if err := validate(ServerConfig, SecretsConfig); err != nil {
		return err
	}

	// Configure OAuth providers
	if err := oauthConfigure(); err != nil {
		return err
	}

	// Configure mailer
	configureMailer()

	// Succeeded
	return nil
}

func configureMailer() {
	// Ignore unless SMTP is enabled
	cfg := &SecretsConfig.SMTPServer
	if !cfg.enabled() {
		return
	}

	// Figure out mailer params
	port, useSSL, useTLS := cfg.MailerSettings()

	// Create a mailer
	util.TheMailer = util.NewSMTPMailer(
		cfg.Host,
		port,
		cfg.User,
		cfg.Pass,
		cfg.EmailFrom,
		cfg.Insecure,
		useSSL,
		useTLS)
	logger.Infof("SMTP configured with server %s:%d%s", cfg.Host, cfg.Port, util.If(cfg.Insecure, " (INSECURE)", ""))
}

// setupLogging sets the correct logging level and format
func setupLogging() {
	// Create a custom backend to get rid of the default date/time format configured in the default backend
	backend := logging.NewLogBackend(os.Stdout, "", 0)
	formatter := logging.MustStringFormatter(
		util.If(
			ServerConfig.NoLogColours,
			`%{time:2006-01-02 15:04:05.000} %{level:-5.5s} %{module:-11.11s} | %{message}`,
			`%{color}%{time:2006-01-02 15:04:05.000} %{color:bold}%{level:-5.5s}%{color:reset} %{color}%{module:-11.11s} | %{message}%{color:reset}`))
	logging.SetBackend(logging.NewBackendFormatter(backend, formatter))

	// Configure logging level
	var logLevel logging.Level
	switch len(ServerConfig.Verbose) {
	case 0:
		logLevel = logging.WARNING
	case 1:
		logLevel = logging.INFO
	default:
		logLevel = logging.DEBUG
	}
	logging.SetLevel(logLevel, "")
}

// unmarshalFile reads in the specified YAML file at the specified path and unmarshalls it into the given variable
func unmarshalFile(filename string, out any) error {
	// Read in the file
	data, err := os.ReadFile(filename)
	if err != nil {
		return err
	}

	// Unmarshal the data
	return yaml.Unmarshal(data, out)
}

// validate every passed instance of Validatable, stopping at the first non-nil error
func validate(vs ...Validatable) error {
	for _, v := range vs {
		if err := v.Validate(); err != nil {
			return err
		}
	}
	return nil
}
