package config

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/x509"
	"encoding/pem"
	"sync"
	"testing"
	"time"

	"github.com/markbates/goth"
	"gitlab.com/comentario/comentario/internal/util"
)

// makeTestP8Key generates a PKCS#8-encoded ECDSA P-256 private key, in the same PEM form as Apple's .p8 key files
func makeTestP8Key(t *testing.T) string {
	t.Helper()
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatalf("ecdsa.GenerateKey() failed: %v", err)
	}
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		t.Fatalf("x509.MarshalPKCS8PrivateKey() failed: %v", err)
	}
	return string(pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}))
}

// setupAppleTest isolates the global config and provider registry for the duration of a test
func setupAppleTest(t *testing.T) {
	t.Helper()
	origServer, origSecrets := ServerConfig, SecretsConfig
	t.Cleanup(func() {
		ServerConfig, SecretsConfig = origServer, origSecrets
		goth.ClearProviders()
		appleSecretState.expires = time.Time{}
	})

	ServerConfig = &ServerConfiguration{parsedBaseURL: mustParseURL("https://comentario.example.com/")}
	SecretsConfig = &SecretsConfiguration{}
	goth.ClearProviders()
	appleSecretState.expires = time.Time{}
}

// useApple fills in a usable Apple config with a freshly generated private key
func useApple(t *testing.T) {
	t.Helper()
	SecretsConfig.IdP.Apple = KeySecretApple{
		KeySecret: KeySecret{Key: "com.example.blog.comentario", Secret: makeTestP8Key(t)},
		TeamID:    "94BW9C26AR",
		KeyID:     "W6X78PL0DM",
	}
}

// appleProvider returns the currently registered Apple provider, or nil if there's none
func appleProvider(t *testing.T) goth.Provider {
	t.Helper()
	p, err := goth.GetProvider("apple")
	if err != nil {
		return nil
	}
	return p
}

func TestAppleOauthConfigure(t *testing.T) {
	t.Run("not configured", func(t *testing.T) {
		setupAppleTest(t)
		if err := appleOauthConfigure(); err != nil {
			t.Errorf("appleOauthConfigure() = %v, want nil", err)
		}
		if p := appleProvider(t); p != nil {
			t.Error("appleOauthConfigure() registered a provider, want none")
		}
		if !appleSecretState.expires.IsZero() {
			t.Errorf("expires = %v, want zero", appleSecretState.expires)
		}
	})

	t.Run("disabled", func(t *testing.T) {
		setupAppleTest(t)
		useApple(t)
		SecretsConfig.IdP.Apple.Disable = true
		if err := appleOauthConfigure(); err != nil {
			t.Errorf("appleOauthConfigure() = %v, want nil", err)
		}
		if p := appleProvider(t); p != nil {
			t.Error("appleOauthConfigure() registered a provider, want none")
		}
	})

	t.Run("malformed private key", func(t *testing.T) {
		setupAppleTest(t)
		useApple(t)
		SecretsConfig.IdP.Apple.Secret = "-----BEGIN PRIVATE KEY-----\nbm90IGEga2V5\n-----END PRIVATE KEY-----\n"
		if err := appleOauthConfigure(); err == nil {
			t.Error("appleOauthConfigure() = nil, want an error so that startup fails")
		}
		if p := appleProvider(t); p != nil {
			t.Error("appleOauthConfigure() registered a provider despite a bad key")
		}
	})

	t.Run("valid private key", func(t *testing.T) {
		setupAppleTest(t)
		useApple(t)
		before := time.Now()
		if err := appleOauthConfigure(); err != nil {
			t.Fatalf("appleOauthConfigure() = %v, want nil", err)
		}
		if p := appleProvider(t); p == nil {
			t.Fatal("appleOauthConfigure() registered no provider")
		}

		// The secret must expire roughly one duration from now
		wantMin, wantMax := before.Add(util.AppleSecretDuration), time.Now().Add(util.AppleSecretDuration)
		if appleSecretState.expires.Before(wantMin) || appleSecretState.expires.After(wantMax) {
			t.Errorf("expires = %v, want within [%v, %v]", appleSecretState.expires, wantMin, wantMax)
		}
	})
}

func TestAppleOauthRefresh(t *testing.T) {
	t.Run("not configured", func(t *testing.T) {
		setupAppleTest(t)

		// Must neither panic nor try to register anything: the zero expiry would otherwise read as "stale"
		if err := appleOauthRefresh(); err != nil {
			t.Errorf("appleOauthRefresh() = %v, want nil", err)
		}
		if p := appleProvider(t); p != nil {
			t.Error("appleOauthRefresh() registered a provider, want none")
		}
		if !appleSecretState.expires.IsZero() {
			t.Errorf("expires = %v, want zero", appleSecretState.expires)
		}
	})

	t.Run("secret still fresh", func(t *testing.T) {
		setupAppleTest(t)
		useApple(t)
		if err := appleOauthConfigure(); err != nil {
			t.Fatalf("appleOauthConfigure() = %v, want nil", err)
		}
		wantProvider, wantExpires := appleProvider(t), appleSecretState.expires

		if err := appleOauthRefresh(); err != nil {
			t.Errorf("appleOauthRefresh() = %v, want nil", err)
		}
		if got := appleProvider(t); got != wantProvider {
			t.Error("appleOauthRefresh() replaced the provider, want it left alone")
		}
		if !appleSecretState.expires.Equal(wantExpires) {
			t.Errorf("expires = %v, want it unchanged at %v", appleSecretState.expires, wantExpires)
		}
	})

	t.Run("secret within the refresh margin", func(t *testing.T) {
		setupAppleTest(t)
		useApple(t)
		if err := appleOauthConfigure(); err != nil {
			t.Fatalf("appleOauthConfigure() = %v, want nil", err)
		}
		oldProvider := appleProvider(t)

		// Move the expiry just inside the refresh margin: the secret is still valid, but due for renewal
		appleSecretState.expires = time.Now().Add(util.AppleSecretRefreshMargin - time.Second)
		oldExpires := appleSecretState.expires

		if err := appleOauthRefresh(); err != nil {
			t.Errorf("appleOauthRefresh() = %v, want nil", err)
		}
		if got := appleProvider(t); got == oldProvider {
			t.Error("appleOauthRefresh() kept the old provider, want it reregistered")
		}
		if !appleSecretState.expires.After(oldExpires) {
			t.Errorf("expires = %v, want later than %v", appleSecretState.expires, oldExpires)
		}
	})

	t.Run("secret already expired", func(t *testing.T) {
		setupAppleTest(t)
		useApple(t)
		if err := appleOauthConfigure(); err != nil {
			t.Fatalf("appleOauthConfigure() = %v, want nil", err)
		}
		oldProvider := appleProvider(t)
		appleSecretState.expires = time.Now().Add(-time.Hour)

		if err := appleOauthRefresh(); err != nil {
			t.Errorf("appleOauthRefresh() = %v, want nil", err)
		}
		if got := appleProvider(t); got == oldProvider {
			t.Error("appleOauthRefresh() kept the old provider, want it reregistered")
		}
		if !appleSecretIsFresh() {
			t.Errorf("expires = %v, want a freshly issued secret", appleSecretState.expires)
		}
	})

	t.Run("regeneration failure keeps the old registration", func(t *testing.T) {
		setupAppleTest(t)
		useApple(t)
		if err := appleOauthConfigure(); err != nil {
			t.Fatalf("appleOauthConfigure() = %v, want nil", err)
		}
		oldProvider := appleProvider(t)

		// Break the key and force a refresh
		SecretsConfig.IdP.Apple.Secret = "-----BEGIN PRIVATE KEY-----\nbm90IGEga2V5\n-----END PRIVATE KEY-----\n"
		appleSecretState.expires = time.Now().Add(-time.Hour)
		if err := appleOauthRefresh(); err == nil {
			t.Error("appleOauthRefresh() = nil, want an error reporting the regeneration failure")
		}

		// The provider must stay registered: taking Apple auth down mid-flight would be worse than letting the token
		// exchange fail
		if got := appleProvider(t); got != oldProvider {
			t.Error("appleOauthRefresh() dropped the provider on a regeneration failure, want it kept")
		}
	})
}

func TestGetFederatedIdP_AppleSecretRefresh(t *testing.T) {
	setupAppleTest(t)
	useApple(t)
	if err := appleOauthConfigure(); err != nil {
		t.Fatalf("appleOauthConfigure() = %v, want nil", err)
	}
	appleSecretState.expires = time.Now().Add(-time.Hour)

	known, configured, provider, fidp := GetFederatedIdP("apple")
	if !known || !configured || provider == nil || fidp == nil {
		t.Fatalf("GetFederatedIdP(apple) = (%v, %v, %v, %v), want a known, configured provider", known, configured, provider, fidp)
	}
	if !appleSecretIsFresh() {
		t.Errorf("expires = %v, want GetFederatedIdP() to have refreshed the secret", appleSecretState.expires)
	}
}

func TestGetFederatedIdP_AppleSecretRefreshFailure(t *testing.T) {
	setupAppleTest(t)
	useApple(t)
	if err := appleOauthConfigure(); err != nil {
		t.Fatalf("appleOauthConfigure() = %v, want nil", err)
	}

	// Break the key and force a refresh on the next lookup
	SecretsConfig.IdP.Apple.Secret = "-----BEGIN PRIVATE KEY-----\nbm90IGEga2V5\n-----END PRIVATE KEY-----\n"
	appleSecretState.expires = time.Now().Add(-time.Hour)

	// A failing refresh must be surfaced as "not configured" rather than handing out a provider with a stale secret
	known, configured, provider, fidp := GetFederatedIdP("apple")
	if !known || configured || provider != nil {
		t.Errorf("GetFederatedIdP(apple) = (%v, %v, %v, %v), want a known but unconfigured provider", known, configured, provider, fidp)
	}
}

func TestGetFederatedIdP_OtherProviderLeavesAppleAlone(t *testing.T) {
	setupAppleTest(t)
	useApple(t)
	if err := appleOauthConfigure(); err != nil {
		t.Fatalf("appleOauthConfigure() = %v, want nil", err)
	}
	stale := time.Now().Add(-time.Hour)
	appleSecretState.expires = stale

	// Looking up an unrelated IdP mustn't touch the Apple secret
	GetFederatedIdP("google")
	if !appleSecretState.expires.Equal(stale) {
		t.Errorf("expires = %v, want it unchanged at %v", appleSecretState.expires, stale)
	}
}

// TestAppleOauthRefresh_Concurrent is primarily meant to be run under -race
func TestAppleOauthRefresh_Concurrent(t *testing.T) {
	setupAppleTest(t)
	useApple(t)
	if err := appleOauthConfigure(); err != nil {
		t.Fatalf("appleOauthConfigure() = %v, want nil", err)
	}
	appleSecretState.expires = time.Now().Add(-time.Hour)

	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() { GetFederatedIdP("apple") })
	}
	wg.Wait()

	appleSecretState.mu.RLock()
	defer appleSecretState.mu.RUnlock()
	if !appleSecretIsFresh() {
		t.Errorf("expires = %v, want a freshly issued secret", appleSecretState.expires)
	}
}
