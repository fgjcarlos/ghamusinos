package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func getAppConfig(t *testing.T, h http.Handler) (*httptest.ResponseRecorder, map[string]any) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/config", nil))
	var body map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("body no es JSON: %v (%s)", err, rec.Body.String())
	}
	return rec, body
}

func TestAppConfig_Clerk(t *testing.T) {
	rec, body := getAppConfig(t, AppConfig(false, "pk_test_abc"))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Errorf("Content-Type = %q", ct)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("Cache-Control = %q", cc)
	}
	auth := body["auth"].(map[string]any)
	if auth["mode"] != "clerk" || auth["clerk_publishable_key"] != "pk_test_abc" {
		t.Errorf("auth = %v", auth)
	}
}

func TestAppConfig_ClerkSinClave(t *testing.T) {
	_, body := getAppConfig(t, AppConfig(false, ""))
	auth := body["auth"].(map[string]any)
	if auth["mode"] != "clerk" {
		t.Errorf("mode = %v", auth["mode"])
	}
	if _, ok := auth["clerk_publishable_key"]; ok {
		t.Errorf("no debería incluir clerk_publishable_key vacía: %v", auth)
	}
}

// Con AUTH_DISABLED la SPA no debe intentar Clerk aunque haya clave.
func TestAppConfig_AuthDisabled(t *testing.T) {
	_, body := getAppConfig(t, AppConfig(true, "pk_test_abc"))
	auth := body["auth"].(map[string]any)
	if auth["mode"] != "disabled" {
		t.Errorf("mode = %v", auth["mode"])
	}
	if _, ok := auth["clerk_publishable_key"]; ok {
		t.Errorf("modo disabled no debería exponer la clave: %v", auth)
	}
}
