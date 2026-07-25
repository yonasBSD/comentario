package config

import (
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/markbates/goth"
	"github.com/markbates/goth/providers/apple"
	"github.com/markbates/goth/providers/facebook"
	"github.com/markbates/goth/providers/github"
	"github.com/markbates/goth/providers/gitlab"
	"github.com/markbates/goth/providers/google"
	"github.com/markbates/goth/providers/openidConnect"
	"github.com/markbates/goth/providers/twitter"
	"gitlab.com/comentario/comentario/internal/api/models"
	"gitlab.com/comentario/comentario/internal/data"
	"gitlab.com/comentario/comentario/internal/util"
)

// FederatedIdProviders accumulates information about all supported ID providers
var FederatedIdProviders = map[models.FederatedIdpID]*data.FederatedIdentityProvider{
	// Predefined providers
	"apple":    {ID: "apple", Name: "Apple", GothName: "apple"},
	"facebook": {ID: "facebook", Name: "Facebook", GothName: "facebook"},
	"github":   {ID: "github", Name: "GitHub", GothName: "github"},
	"gitlab":   {ID: "gitlab", Name: "GitLab", GothName: "gitlab"},
	"google":   {ID: "google", Name: "Google", GothName: "google"},
	"twitter":  {ID: "twitter", Name: "Twitter", GothName: "twitter"},
}

// GetFederatedIdP returns whether federated identity provider is known and configured, and if yes, its Provider
// interface
func GetFederatedIdP(id models.FederatedIdpID) (known, configured bool, provider goth.Provider, fidp *data.FederatedIdentityProvider) {
	// Look up the IdP
	if fidp, known = FederatedIdProviders[id]; !known {
		return
	}

	// The Apple client secret is a JWT with a limited validity, so make sure it's still current before handing the
	// provider out
	if id == "apple" {
		appleOauthRefresh()
	}

	// IdP found, now verify it's configured
	provider, err := goth.GetProvider(fidp.GothName)
	configured = err == nil
	return
}

// oauthConfigure configures federated (OAuth) authentication
func oauthConfigure() error {
	if err := appleOauthConfigure(); err != nil {
		return err
	}
	facebookOauthConfigure()
	githubOauthConfigure()
	gitlabOauthConfigure()
	googleOauthConfigure()
	twitterOauthConfigure()
	return oidcConfigure()
}

// oauthCallbackURL returns the full callback URL for the provider with the given ID
func oauthCallbackURL(id string) string {
	return ServerConfig.URLForAPI(fmt.Sprintf("oauth/%s/callback", id), nil)
}

// appleSecretState guards the expiry time of the client secret the Apple provider is currently registered with
var appleSecretState struct {
	mu      sync.RWMutex
	expires time.Time // When the current client secret expires; zero if the provider isn't registered (yet)
}

// appleOauthConfigure configures federated authentication via Apple
func appleOauthConfigure() error {
	c := &SecretsConfig.IdP.Apple
	if !c.Usable() {
		logger.Debug("Apple auth isn't configured or enabled")
		return nil
	}

	// Register the provider right away, so that a malformed private key is reported as a startup failure and not only
	// when the first user tries to log in
	appleSecretState.mu.Lock()
	defer appleSecretState.mu.Unlock()
	if err := appleOauthRegister(); err != nil {
		return err
	}

	logger.Infof("Registering Apple OAuth2 provider for client %s", c.Key)
	return nil
}

// appleOauthRegister generates a new Apple client secret and (re)registers the Apple provider with it. The caller must
// hold appleSecretState.mu for writing
func appleOauthRegister() error {
	// Apple expects a signed JWT as the client secret, which has to be generated from the private key. It's only ever
	// presented to Apple during the token exchange and never registered with them, so issuing a short-lived one costs
	// nothing but limits the damage should it leak
	c := &SecretsConfig.IdP.Apple
	now := time.Now()
	exp := now.Add(util.AppleSecretDuration)
	secret, err := apple.MakeSecret(apple.SecretParams{
		PKCS8PrivateKey: c.Secret,
		TeamId:          c.TeamID,
		KeyId:           c.KeyID,
		ClientId:        c.Key,
		Iat:             int(now.Unix()),
		Exp:             int(exp.Unix()),
	})
	if err != nil {
		return fmt.Errorf("failed to generate Apple client secret: %w", err)
	}

	goth.UseProviders(
		apple.New(
			c.Key,
			*secret,
			oauthCallbackURL("apple"),
			nil,
			apple.ScopeName,
			apple.ScopeEmail),
	)
	appleSecretState.expires = exp
	return nil
}

// appleOauthRefresh regenerates the Apple client secret, reregistering the provider, if the current secret is about to
// expire. It's a no-op when Apple auth isn't configured
func appleOauthRefresh() {
	if !SecretsConfig.IdP.Apple.Usable() {
		return
	}

	// Check the expiry under a read lock first, since the secret is still fresh on all but a handful of calls
	appleSecretState.mu.RLock()
	fresh := appleSecretIsFresh()
	appleSecretState.mu.RUnlock()
	if fresh {
		return
	}

	appleSecretState.mu.Lock()
	defer appleSecretState.mu.Unlock()

	// Recheck now we hold the write lock, since another goroutine may have regenerated the secret in the meantime
	if appleSecretIsFresh() {
		return
	}

	// Hang on to the existing registration on failure: the current secret may well still be valid, and if it isn't,
	// the token exchange will fail with a meaningful error anyway. There's no sane way to abort the server here
	if err := appleOauthRegister(); err != nil {
		logger.Errorf("Failed to refresh the Apple client secret: %v", err)
	} else {
		logger.Debugf("Regenerated the Apple client secret for client %s", SecretsConfig.IdP.Apple.Key)
	}
}

// appleSecretIsFresh returns whether the current Apple client secret is valid for long enough to be used. The caller
// must hold appleSecretState.mu (for either reading or writing)
func appleSecretIsFresh() bool {
	return time.Now().Before(appleSecretState.expires.Add(-util.AppleSecretRefreshMargin))
}

// facebookOauthConfigure configures federated authentication via Facebook
func facebookOauthConfigure() {
	if !SecretsConfig.IdP.Facebook.Usable() {
		logger.Debug("Facebook auth isn't configured or enabled")
		return
	}

	logger.Infof("Registering Facebook OAuth2 provider for client %s", SecretsConfig.IdP.Facebook.Key)
	goth.UseProviders(
		facebook.New(
			SecretsConfig.IdP.Facebook.Key,
			SecretsConfig.IdP.Facebook.Secret,
			oauthCallbackURL("facebook"),
			"email",
			"public_profile"),
	)
}

// githubOauthConfigure configures federated authentication via GitHub
func githubOauthConfigure() {
	if !SecretsConfig.IdP.GitHub.Usable() {
		logger.Debug("GitHub auth isn't configured or enabled")
		return
	}

	logger.Infof("Registering GitHub OAuth2 provider for client %s", SecretsConfig.IdP.GitHub.Key)
	goth.UseProviders(
		github.New(
			SecretsConfig.IdP.GitHub.Key,
			SecretsConfig.IdP.GitHub.Secret,
			oauthCallbackURL("github"),
			"read:user",
			"user:email"),
	)
}

// gitlabOauthConfigure configures federated authentication via GitLab
func gitlabOauthConfigure() {
	c := &SecretsConfig.IdP.GitLab
	if !c.Usable() {
		logger.Debug("GitLab auth isn't configured or enabled")
		return
	}

	if c.URL == "" {
		logger.Infof("Registering GitLab OAuth2 provider for client %s", c.Key)
	} else {
		// Customise the endpoint when a custom GitLab URL is given
		u := strings.TrimSuffix(c.URL, "/")
		gitlab.AuthURL = u + "/oauth/authorize"
		gitlab.TokenURL = u + "/oauth/token"
		gitlab.ProfileURL = u + "/api/v4/user"
		logger.Infof("Registering GitLab OAuth2 provider for client %s and URL %q", c.Key, c.URL)
	}
	goth.UseProviders(gitlab.New(c.Key, c.Secret, oauthCallbackURL("gitlab"), "read_user"))
}

// googleOauthConfigure configures federated authentication via Google
func googleOauthConfigure() {
	if !SecretsConfig.IdP.Google.Usable() {
		logger.Debug("Google auth isn't configured or enabled")
		return
	}

	logger.Infof("Registering Google OAuth2 provider for client %s", SecretsConfig.IdP.Google.Key)
	goth.UseProviders(
		google.New(
			SecretsConfig.IdP.Google.Key,
			SecretsConfig.IdP.Google.Secret,
			oauthCallbackURL("google"),
			"email",
			"profile"),
	)
}

// twitterOauthConfigure configures federated authentication via Twitter
func twitterOauthConfigure() {
	if !SecretsConfig.IdP.Twitter.Usable() {
		logger.Debug("Twitter auth isn't configured or enabled")
		return
	}

	logger.Infof("Registering Twitter OAuth2 provider for client %s", SecretsConfig.IdP.Twitter.Key)
	goth.UseProviders(
		twitter.New(
			SecretsConfig.IdP.Twitter.Key,
			SecretsConfig.IdP.Twitter.Secret,
			oauthCallbackURL("twitter")),
	)
}

// oidcConfigure configures federated authentication via OIDC providers
func oidcConfigure() error {
	cnt := 0
	for _, p := range SecretsConfig.IdP.OIDC {
		// Skip unusable ones
		if !p.Usable() {
			continue
		}

		// Instantiate a new OIDC provider. This will also retrieve its configuration via discovery
		qid := p.QualifiedID()
		op, err := openidConnect.NewNamed(
			p.ID,
			p.Key,
			p.Secret,
			oauthCallbackURL(qid),
			strings.TrimSuffix(p.URL, "/")+"/.well-known/openid-configuration",
			p.Scopes...)
		if err != nil {
			return fmt.Errorf("failed to add OIDC provider (ID=%q): %w", p.ID, err)
		}

		// Set the name explicitly to override goth's name assigning logic that adds a suffix
		op.SetName(qid)

		// Register the provider
		logger.Infof("Registering OIDC provider (ID=%q) for client %s", p.ID, p.Key)
		goth.UseProviders(op)

		// Add it to the configured providers map
		mid := models.FederatedIdpID(qid)
		FederatedIdProviders[mid] = &data.FederatedIdentityProvider{
			ID:       mid,
			Name:     p.Name,
			GothName: qid,
		}
		cnt++
	}

	// If no configure providers available
	if cnt == 0 {
		logger.Debug("No OIDC providers configured or enabled")
	}
	return nil
}
