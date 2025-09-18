package main

//go:generate rm -rf internal/api/models internal/api/restapi/operations
//go:generate swagger generate server --exclude-main --name Comentario --target internal/api --spec ./resources/swagger/swagger.yml --principal gitlab.com/comentario/comentario/internal/data.User

import (
	"embed"
	"encoding/json"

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

func main() {
	// Init the version service
	svc.Services.VersionService().Init(version, date)

	// Load the embedded Swagger file
	swaggerSpec, err := loads.Analyzed(restapi.SwaggerJSON, "")
	if err != nil {
		logger.Fatal(err)
	}

	// Create new service API
	server := restapi.NewServer(operations.NewComentarioAPI(swaggerSpec))
	defer util.LogError(server.Shutdown, "server.Shutdown()")

	// Load configurations
	if err := config.Load(server); err != nil {
		logger.Fatalf("Failed to post-process configuration: %v", err)
	}

	// Link the translations to the embedded filesystem
	config.I18nFS = &i18nFS

	// Log the currently used server config
	if logger.IsEnabledFor(logging.INFO) {
		jc, _ := json.MarshalIndent(config.ServerConfig, "", "    ")
		logger.Infof("Using configuration:\n%s", jc)
	}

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
