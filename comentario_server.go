package main

//go:generate rm -rf internal/api/models internal/api/restapi/operations
//go:generate swagger generate server --exclude-main --flag-strategy=flag --name Comentario --target internal/api --spec ./resources/swagger/swagger.yml --principal gitlab.com/comentario/comentario/internal/data.User

import (
	"embed"

	"github.com/go-openapi/loads"
	"github.com/op/go-logging"
	"gitlab.com/comentario/comentario/internal/api/restapi"
	"gitlab.com/comentario/comentario/internal/api/restapi/operations"
	"gitlab.com/comentario/comentario/internal/config"
	"gitlab.com/comentario/comentario/internal/svc"
	"gitlab.com/comentario/comentario/internal/util"
)

// logger represents a package-wide logger instance
var logger = logging.MustGetLogger("main")

// Variables set during build
var (
	version = "(?)"
	date    = "(?)"
)

//go:embed resources/i18n/*.yaml
var i18nFS embed.FS // Translations

//go:embed resources/db
var dbMigrationsFS embed.FS // DB migrations

//go:embed all:resources/templates
var templatesFS embed.FS // Templates

func main() {
	// Initialise the config
	initConfig()

	// Create a new server
	server := createServer()
	defer util.LogError(server.Shutdown, "server.Shutdown()")

	// Load and init plugins. It has to happen *before* API configuration and service initialisation, because they take
	// plugin configs into account
	if err := svc.Services.PluginManager().Init(); err != nil {
		logger.Fatalf("Failed to init plugin manager: %v", err)
	}

	// Configure the API
	server.ConfigureAPI()

	// Initialise the service manager
	svc.Services.Initialise()

	// Serve the API
	if err := server.Serve(); err != nil {
		logger.Fatalf("Serve() failed: %v", err)
	}
}

// initConfig initialises server configuration
func initConfig() {
	// Link the embedded filesystem resources
	config.I18nFS = &i18nFS
	config.DBMigrationsFS = &dbMigrationsFS
	config.TemplatesFS = &templatesFS

	// Init the version service
	svc.Services.VersionService().Init(version, date)

	// Load configurations
	if err := config.Load(); err != nil {
		logger.Fatalf("Failed to load config: %v", err)
	}

	// Log the currently used server config
	logger.Infof("Using configuration:\n%s", config.ServerConfig)
}

// createServer instantiates and configures a new API server
func createServer() *restapi.Server {
	// Load the embedded Swagger file
	swaggerSpec, err := loads.Analyzed(restapi.SwaggerJSON, "")
	if err != nil {
		logger.Fatal(err)
	}

	// Create new service API and a new API server
	server := restapi.NewServer(operations.NewComentarioAPI(swaggerSpec))

	// Configure the server
	c := config.ServerConfig
	server.CleanupTimeout = c.CleanupTimeout
	server.GracefulTimeout = c.GracefulTimeout
	server.MaxHeaderSize = c.MaxHeaderSize
	server.Host = c.Host
	server.Port = c.Port
	server.ListenLimit = c.MaxListen
	server.KeepAlive = c.KeepAlive
	server.ReadTimeout = c.ReadTimeout
	server.WriteTimeout = c.WriteTimeout
	server.TLSHost = c.TLS.Host
	server.TLSPort = c.TLS.Port
	server.TLSCertificate = string(c.TLS.Certificate)
	server.TLSCertificateKey = string(c.TLS.CertificateKey)
	server.TLSCACertificate = string(c.TLS.CACertificate)
	server.TLSListenLimit = c.TLS.MaxListen
	server.TLSKeepAlive = c.TLS.KeepAlive
	server.TLSReadTimeout = c.TLS.ReadTimeout
	server.TLSWriteTimeout = c.TLS.WriteTimeout
	return server
}
