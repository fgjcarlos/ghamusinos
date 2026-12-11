package config

import (
	"encoding/base64"
	"strings"
	"testing"
)

func pk(prefix, payload string) string {
	return prefix + base64.StdEncoding.EncodeToString([]byte(payload))
}

// TestClerkFrontendAPIHost cubre el formato de la publishable key de Clerk
// (issue #306): prefijo pk_test_/pk_live_ + base64("<host>$").
func TestClerkFrontendAPIHost(t *testing.T) {
	cases := []struct {
		name, key, want string
	}{
		{"development", pk("pk_test_", "cute-otter-12.clerk.accounts.dev$"), "cute-otter-12.clerk.accounts.dev"},
		{"production", pk("pk_live_", "clerk.ghamusinos.example$"), "clerk.ghamusinos.example"},
		{"sin padding", strings.TrimRight(pk("pk_test_", "clerk.example.com$"), "="), "clerk.example.com"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			got, err := ClerkFrontendAPIHost(tc.key)
			if err != nil {
				t.Fatalf("error inesperado: %v", err)
			}
			if got != tc.want {
				t.Errorf("host = %q, quería %q", got, tc.want)
			}
		})
	}
}

// TestClerkFrontendAPIHost_Rechaza: el host acaba en la cabecera CSP, así
// que una clave mal formada o con caracteres que rompan la cabecera falla
// al arrancar.
func TestClerkFrontendAPIHost_Rechaza(t *testing.T) {
	cases := map[string]string{
		"secret key":      "sk_test_abc",
		"sin prefijo":     base64.StdEncoding.EncodeToString([]byte("clerk.example.com$")),
		"no base64":       "pk_test_%%%",
		"sin dólar":       pk("pk_test_", "clerk.example.com"),
		"inyección CSP":   pk("pk_test_", "clerk.example.com; script-src *$"),
		"espacio":         pk("pk_test_", "clerk example.com$"),
		"sin punto":       pk("pk_test_", "localhost$"),
		"etiqueta vacía":  pk("pk_test_", "clerk..example.com$"),
		"guion al inicio": pk("pk_test_", "-clerk.example.com$"),
		"vacía":           "pk_live_",
	}
	for name, key := range cases {
		t.Run(name, func(t *testing.T) {
			if host, err := ClerkFrontendAPIHost(key); err == nil {
				t.Errorf("esperaba error, host = %q", host)
			}
		})
	}
}

// TestLoad_ClerkPublishableKey verifica que Load lee la clave y deriva el
// host del Frontend API, y que una clave inválida impide arrancar.
func TestLoad_ClerkPublishableKey(t *testing.T) {
	base := func(t *testing.T) {
		t.Setenv("DATABASE_URL", "postgres://test:test@localhost/test")
		t.Setenv("ENV", "production")
		t.Setenv("CLERK_JWKS_URL", "https://clerk.example.com/.well-known/jwks.json")
		t.Setenv("CLERK_ISSUER", "https://clerk.example.com")
		unsetPoolEnv(t)
		unsetStravaEnv(t)
	}

	t.Run("válida", func(t *testing.T) {
		base(t)
		key := pk("pk_live_", "clerk.example.com$")
		t.Setenv("CLERK_PUBLISHABLE_KEY", " "+key+" ")
		cfg, err := Load()
		if err != nil {
			t.Fatalf("Load() error inesperado: %v", err)
		}
		if cfg.ClerkPublishableKey != key || cfg.ClerkFrontendAPI != "clerk.example.com" {
			t.Errorf("key=%q fapi=%q", cfg.ClerkPublishableKey, cfg.ClerkFrontendAPI)
		}
	})

	t.Run("ausente", func(t *testing.T) {
		base(t)
		t.Setenv("CLERK_PUBLISHABLE_KEY", "")
		cfg, err := Load()
		if err != nil {
			t.Fatalf("Load() error inesperado: %v", err)
		}
		if cfg.ClerkPublishableKey != "" || cfg.ClerkFrontendAPI != "" {
			t.Errorf("key=%q fapi=%q, quería vacíos", cfg.ClerkPublishableKey, cfg.ClerkFrontendAPI)
		}
	})

	t.Run("inválida", func(t *testing.T) {
		base(t)
		t.Setenv("CLERK_PUBLISHABLE_KEY", "sk_live_secret")
		if _, err := Load(); err == nil || !strings.Contains(err.Error(), "CLERK_PUBLISHABLE_KEY") {
			t.Fatalf("error = %v, debería mencionar CLERK_PUBLISHABLE_KEY", err)
		}
	})
}
