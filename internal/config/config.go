package config

import (
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"slices"
	"strings"
	"time"

	"github.com/go-openapi/runtime/flagext"
	"github.com/jessevdk/go-flags"
	"github.com/op/go-logging"
	"gitlab.com/comentario/comentario/internal/util"
	"gopkg.in/yaml.v3"
)

const (
	EmbedDBMigrationPath = "resources/db"        // Base path to DB migrations in the embedded filesystem
	EmbedTemplatePath    = "resources/templates" // Base path to templates in the embedded filesystem
)

// Validatable allows to validate the given instance
type Validatable interface {
	Validate() error
}

// LoggingConfiguration stores logging configuration
type LoggingConfiguration struct {
	Level    string `long:"level"    yaml:"level"   description:"Log verbosity level"      env:"LEVEL"    default:"warning" choice:"warning" choice:"info" choice:"debug"`
	NoColour bool   `long:"no-color" yaml:"noColor" description:"Disable log colouring"    env:"NO_COLOR"`
	FullIPs  bool   `long:"full-ips" yaml:"fullIPs" description:"Log IP addresses in full" env:"FULL_IPS"`
}

// Validate the configuration
func (c *LoggingConfiguration) Validate() error {
	levels := []string{"warning", "info", "debug"}
	if !slices.Contains(levels, c.Level) {
		return fmt.Errorf("invalid log.level %q. Allowed values are: %v", c.Level, levels)
	}
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// TLSConfiguration stores TLS server configuration
type TLSConfiguration struct {
	Host           string         `long:"host"          yaml:"host"           description:"IP to listen on for TLS (default: value of host)"  env:"HOST"`
	Port           int            `long:"port"          yaml:"port"           description:"Port to listen on for TLS (default: random value)" env:"PORT"`
	Certificate    flags.Filename `long:"certificate"   yaml:"certificate"    description:"Certificate to use for TLS"                        env:"CERTIFICATE"`
	CertificateKey flags.Filename `long:"key"           yaml:"certificateKey" description:"Private key to use for TLS"                        env:"PRIVATE_KEY"`
	CACertificate  flags.Filename `long:"ca"            yaml:"CACertificate"  description:"Certificate authority file for mutual TLS auth"    env:"CA_CERTIFICATE"`
	MaxListen      int            `long:"maxListen"     yaml:"maxListen"      description:"Max. number of outstanding TLS requests"           env:"MAX_LISTEN"`
	KeepAlive      time.Duration  `long:"keep-alive"    yaml:"keepAlive"      description:"TCP keepalive timeout on accepted connections"     env:"KEEP_ALIVE"`
	ReadTimeout    time.Duration  `long:"read-timeout"  yaml:"readTimeout"    description:"Max. duration before request read times out"       env:"READ_TIMEOUT"`
	WriteTimeout   time.Duration  `long:"write-timeout" yaml:"writeTimeout"   description:"Max. duration before response write times out"     env:"WRITE_TIMEOUT"`
}

// Validate the configuration
func (c *TLSConfiguration) Validate() error {
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// DBConfiguration stores database configuration
type DBConfiguration struct {
	MaxIdleConnections int  `long:"max-idle-conns" yaml:"maxIdleConns"    description:"Max. number of idle connections" env:"MAX_IDLE_CONNS" default:"10"`
	Debug              bool `long:"debug"          yaml:"debug,omitempty" description:"Enable database debug logging"`
}

// Validate the configuration
func (c *DBConfiguration) Validate() error {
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
	if c.MaxDays <= 0 {
		return fmt.Errorf("stats.maxDays must be positive (%d provided)", c.MaxDays)
	}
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
		return fmt.Errorf("lu.maxClients cannot be negative (%d provided)", c.MaxClients)
	}
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// DevConfiguration stores development configuration
type DevConfiguration struct {
	DisableXSRF bool `long:"disable-xsrf" yaml:"disableXSRF,omitempty" description:"Disable XSRF protection"`
	SwaggerUI   bool `long:"swagger-ui"   yaml:"swaggerUI,omitempty"   description:"Enable Swagger UI at /api/docs"`
	E2e         bool `long:"e2e"          yaml:"e2e,omitempty"         description:"Run server in end-2-end testing mode"`
}

// Validate the configuration
func (c *DevConfiguration) Validate() error {
	return nil
}

//----------------------------------------------------------------------------------------------------------------------

// ServerConfiguration stores Comentario server configuration
type ServerConfiguration struct {
	// Flags
	ConfigFile        string           `short:"c" long:"config"     yaml:"-"                    description:"Path to YAML configuration file"           env:"CONFIG_FILE"`
	ConfigWriteTo     string           `long:"config-write-to"      yaml:"-"                    description:"Save current config to given YAML file and exit"`
	SecretsFile       string           `long:"secrets"              yaml:"secrets"              description:"Path to YAML file with secrets"            env:"SECRETS_FILE"`
	Verbose           []bool           `short:"v" long:"verbose"    yaml:"-"                    description:"Verbose logging (-vv for debug; see also log.level)"`
	Host              string           `long:"host"                 yaml:"host"                 description:"IP to listen on"                           env:"HOST"                 default:"localhost"`
	Port              int              `long:"port"                 yaml:"port"                 description:"Port to listen on"                         env:"PORT"                 default:"8080"`
	MaxListen         int              `long:"max-listen"           yaml:"maxListen,omitempty"  description:"Max. number of outstanding requests"       env:"MAX_LISTEN"`
	CleanupTimeout    time.Duration    `long:"cleanup-timeout"      yaml:"cleanupTimeout"       description:"Grace period before killing an idle connection"                       default:"10s"`
	GracefulTimeout   time.Duration    `long:"graceful-timeout"     yaml:"gracefulTimeout"      description:"Grace period before shutting down server"                             default:"15s"`
	MaxHeaderSize     flagext.ByteSize `long:"max-header-size"      yaml:"maxHeaderSize"        description:"Max. request header size"                                             default:"1MiB"`
	KeepAlive         time.Duration    `long:"keep-alive"           yaml:"keepAlive"            description:"TCP keepalive timeout on accepted connections"                        default:"3m"`
	ReadTimeout       time.Duration    `long:"read-timeout"         yaml:"readTimeout"          description:"Max. duration before request read times out"                          default:"30s"`
	WriteTimeout      time.Duration    `long:"write-timeout"        yaml:"writeTimeout"         description:"Max. duration before response write times out"                        default:"60s"`
	BaseURL           string           `long:"base-url"             yaml:"baseUrl"              description:"Server's own base URL"                     env:"BASE_URL"             default:"http://localhost:8080"`
	BaseDocsURL       string           `long:"base-docs-url"        yaml:"baseDocsUrl"          description:"Base documentation URL"                    env:"BASE_DOCS_URL"        default:"https://docs.comentario.app"`
	TermsOfServiceURL string           `long:"tos-url"              yaml:"tosUrl"               description:"URL of the Terms of Service page"          env:"TOS_URL"`
	PrivacyPolicyURL  string           `long:"privacy-policy-url"   yaml:"privacyPolicyUrl"     description:"URL of the Privacy Policy page"            env:"PRIVACY_POLICY_URL"`
	CDNURL            string           `long:"cdn-url"              yaml:"cdnUrl,omitempty"     description:"Static file CDN URL (default: base URL)"   env:"CDN_URL"`
	PluginPath        string           `long:"plugin-path"          yaml:"pluginPath,omitempty" description:"Path to plugins"                           env:"PLUGIN_PATH"`
	StaticPath        string           `long:"static-path"          yaml:"staticPath"           description:"Path to static files"                      env:"STATIC_PATH"          default:"."`
	Superuser         string           `long:"superuser"            yaml:"superuser,omitempty"  description:"ID or email of user to be made superuser"  env:"SUPERUSER"`
	HomeContentURL    string           `long:"home-content-url"     yaml:"homeContentUrl"       description:"URL of a HTML page to display on homepage" env:"HOME_CONTENT_URL"`
	MaxImportFileSize flagext.ByteSize `long:"max-import-file-size" yaml:"maxImportFileSize"    description:"Max. import file size"                     env:"MAX_IMPORT_FILE_SIZE" default:"10MiB"`

	// Option groups
	Logging    LoggingConfiguration    `group:"Logging Options"     namespace:"log"   env-namespace:"LOG"   yaml:"log"`
	DB         DBConfiguration         `group:"Database Options"    namespace:"db"    env-namespace:"DB"    yaml:"db"`
	TLS        TLSConfiguration        `group:"TLS Options"         namespace:"tls"   env-namespace:"TLS"   yaml:"tls,omitempty"`
	Stats      StatsConfiguration      `group:"Statistics Options"  namespace:"stats" env-namespace:"STATS" yaml:"stats"`
	LiveUpdate LiveUpdateConfiguration `group:"LiveUpdate Options"  namespace:"lu"                          yaml:"liveUpdate"`
	Dev        DevConfiguration        `group:"Development Options" namespace:"dev"                         yaml:"dev,omitempty"`

	// Dynamic config defaults
	DynCfgDefaults map[string]any `no-flag:"true" yaml:"dynamicConfigDefaults,omitempty"`

	parsedBaseURL *url.URL // The parsed base URL
	parsedCDNURL  *url.URL // The parsed CDN URL
	useHTTPS      bool     // Whether the base URL is an HTTPS one
}

var (
	logger         = logging.MustGetLogger("config") // Package-wide logger instance
	ServerConfig   = &ServerConfiguration{}          // Server configuration derived from the command-line switches and environment vars
	I18nFS         *embed.FS                         // Embedded translations linked to during bootstrapping
	DBMigrationsFS *embed.FS                         // Embedded DB migrations
	TemplatesFS    *embed.FS                         // Embedded templates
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

// String returns a JSON-formatted representation of the config
func (sc *ServerConfiguration) String() string {
	jc, err := json.MarshalIndent(sc, "", "    ")
	if err != nil {
		return err.Error()
	}
	return string(jc)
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

	// Validate nested configs
	return validate(&sc.Logging, &sc.DB, &sc.TLS, &sc.Stats, &sc.LiveUpdate, &sc.Dev)
}

// setupLogging sets the correct logging level and format according to this configuration
func (sc *ServerConfiguration) setupLogging() {
	// Create a custom backend to get rid of the default date/time format configured in the default backend
	backend := logging.NewLogBackend(os.Stdout, "", 0)
	formatter := logging.MustStringFormatter(
		util.If(
			sc.Logging.NoColour,
			`%{time:2006-01-02 15:04:05.000} %{level:-5.5s} %{module:-11.11s} | %{message}`,
			`%{color}%{time:2006-01-02 15:04:05.000} %{color:bold}%{level:-5.5s}%{color:reset} %{color}%{module:-11.11s} | %{message}%{color:reset}`))
	logging.SetBackend(logging.NewBackendFormatter(backend, formatter))

	// Configure logging level
	logLevel := logging.WARNING
	switch sc.Logging.Level {
	case "info":
		logLevel = logging.INFO
	case "debug":
		logLevel = logging.DEBUG
	}
	logging.SetLevel(logLevel, "")
}

//----------------------------------------------------------------------------------------------------------------------

// IsXSRFSafe returns whether the given request is exempt from the XSRF (cross-origin) check. Safe HTTP methods are not
// considered here: they're always allowed by the cross-origin protection itself
func IsXSRFSafe(r *http.Request) bool {
	// Only handle requests mapping to a path under the base
	if ok, p := ServerConfig.PathOfBaseURL(r.URL.Path); ok {
		// Safe if it's a known "safe path"
		return util.XSRFSafePaths.Has(p)
	}

	// (Potentially) not safe
	return false
}

// Load all configurations (server, secrets, OAuth etc.) from the available sources: CLI options, environment, YAML files
func Load() error {
	parser := flags.NewParser(ServerConfig, flags.Default)
	parser.ShortDescription = util.ApplicationName

	// Parse the command line
	if _, err := parser.Parse(); err != nil {
		code := 1
		// If a help option was specified, just exit without error
		if fe, ok := errors.AsType[*flags.Error](err); ok && errors.Is(fe.Type, flags.ErrHelp) {
			code = 0
		}
		os.Exit(code)
	}

	// If 'verbose' is provided, it overwrites any named log level (but still can be overridden via a config file)
	switch len(ServerConfig.Verbose) {
	case 1:
		ServerConfig.Logging.Level = "info"
	case 2:
		ServerConfig.Logging.Level = "debug"
	}

	// Load the YAML config file, if any
	if fn := ServerConfig.ConfigFile; fn != "" {
		if err := unmarshalFile(fn, ServerConfig); err != nil {
			return fmt.Errorf("failed to load configuration file %q: %w", fn, err)
		}
	}

	// Configure logging
	ServerConfig.setupLogging()

	// Load secrets
	if err := loadSecrets(); err != nil {
		return err
	}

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

	// If saving config is requested
	if fn := ServerConfig.ConfigWriteTo; fn != "" {
		// Marshal the config in use
		yc, err := yaml.Marshal(ServerConfig)
		if err != nil {
			return err
		}

		// Write out the YAML
		if err := os.WriteFile(fn, yc, 0660); err != nil {
			return fmt.Errorf("failed to save configuration file %q: %w", fn, err)
		}

		// Write succeeded: exit the server
		fmt.Printf("Saved configuration to %q (%d bytes)\n", fn, len(yc))
		os.Exit(0)
	}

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

// loadSecrets loads secrets
func loadSecrets() error {
	// Load secrets from the file, if it's provided
	if ServerConfig.SecretsFile != "" {
		if err := unmarshalFile(ServerConfig.SecretsFile, SecretsConfig); err != nil {
			return err
		}
	}

	// Scan the environment in case there's any overrides
	if err := LoadEnv("COMENTARIO_", SecretsConfig); err != nil {
		return err
	}

	// Succeeded
	return nil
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
