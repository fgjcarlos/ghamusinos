package handlers

import (
	"encoding/json"
	"net/http"
)

// AuthMode values of GET /api/config.
const (
	// AuthModeClerk: la SPA inicia sesión con Clerk y manda su JWT.
	AuthModeClerk = "clerk"
	// AuthModeDisabled: AUTH_DISABLED=true en el servidor (solo desarrollo);
	// la API usa un usuario sintético y la SPA no pide login.
	AuthModeDisabled = "disabled"
)

// AppConfigAuth is the auth block of the SPA's public config.
type AppConfigAuth struct {
	Mode string `json:"mode"`
	// ClerkPublishableKey is empty when mode is "disabled" or the server has
	// no CLERK_PUBLISHABLE_KEY; the SPA then explains what is missing.
	ClerkPublishableKey string `json:"clerk_publishable_key,omitempty"`
}

// AppConfigResponse is the body of GET /api/config.
type AppConfigResponse struct {
	Auth AppConfigAuth `json:"auth"`
}

// AppConfig serves the public runtime configuration the SPA needs before it
// has a session (issue #306). Reading the publishable key at runtime keeps
// one binary valid for every environment instead of baking it into the
// embedded frontend at build time.
func AppConfig(authDisabled bool, clerkPublishableKey string) http.Handler {
	resp := AppConfigResponse{Auth: AppConfigAuth{Mode: AuthModeClerk, ClerkPublishableKey: clerkPublishableKey}}
	if authDisabled {
		resp.Auth = AppConfigAuth{Mode: AuthModeDisabled}
	}
	body, err := json.Marshal(resp)
	if err != nil {
		panic(err) // static struct of strings: cannot fail
	}
	return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write(body)
	})
}
