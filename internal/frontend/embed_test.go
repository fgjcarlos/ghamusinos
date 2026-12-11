package frontend

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

// fsConBuild simula un FS con build real (index.html + un asset).
var fsConBuild = fstest.MapFS{
	"index.html": {
		Data: []byte(`<!DOCTYPE html><html><body>Ghamusinos App</body></html>`),
	},
	"assets/app.js": {
		Data: []byte(`console.log("ghamusinos")`),
	},
}

// fsSinBuild simula un FS placeholder (sin build ejecutado).
var fsSinBuild = fstest.MapFS{
	".gitkeep": {Data: []byte{}},
}

func TestSPAHandler_IndexEnRaiz(t *testing.T) {
	h := NewSPAHandler(fsConBuild)
	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("GET / quería 200, obtuvo %d", rec.Code)
	}
	body, _ := io.ReadAll(rec.Body)
	if len(body) == 0 {
		t.Fatal("GET / devolvió cuerpo vacío")
	}
}

func TestSPAHandler_FallbackRutaCliente(t *testing.T) {
	h := NewSPAHandler(fsConBuild)
	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/lab/entrenos/2024", nil)
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("GET /lab/entrenos/2024 quería 200 (fallback index.html), obtuvo %d", rec.Code)
	}
	body, _ := io.ReadAll(rec.Body)
	if len(body) == 0 {
		t.Fatal("fallback devolvió cuerpo vacío")
	}
}

func TestSPAHandler_AssetExistente(t *testing.T) {
	h := NewSPAHandler(fsConBuild)
	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/assets/app.js", nil)
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("GET /assets/app.js quería 200, obtuvo %d", rec.Code)
	}
	body, _ := io.ReadAll(rec.Body)
	expected := `console.log("ghamusinos")`
	if string(body) != expected {
		t.Fatalf("contenido del asset = %q, quería %q", string(body), expected)
	}
}

func TestSPAHandler_SinIndexDevuelve503(t *testing.T) {
	h := NewSPAHandler(fsSinBuild)
	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	rec := httptest.NewRecorder()

	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("sin index.html quería 503, obtuvo %d", rec.Code)
	}
}

// TestSPAHandler_CacheHeaders: la PWA (issue #368) necesita que sw.js,
// index.html y el manifiesto se revaliden siempre, y que los assets con
// hash se cacheen para siempre.
func TestSPAHandler_CacheHeaders(t *testing.T) {
	fsys := fstest.MapFS{
		"index.html":           {Data: []byte(`<!DOCTYPE html><html></html>`)},
		"sw.js":                {Data: []byte(`self.addEventListener("install", () => {})`)},
		"manifest.webmanifest": {Data: []byte(`{"name":"Ghamusinos"}`)},
		"assets/index-abc.js":  {Data: []byte(`console.log(1)`)},
		"pwa-192x192.png":      {Data: []byte{0x89, 'P', 'N', 'G'}},
	}
	h := NewSPAHandler(fsys)
	cases := []struct {
		path, cacheControl, contentType string
	}{
		{"/", "no-cache", "text/html; charset=utf-8"},
		{"/actividades/42", "no-cache", "text/html; charset=utf-8"},
		{"/sw.js", "no-cache", "text/javascript; charset=utf-8"},
		{"/manifest.webmanifest", "no-cache", "application/manifest+json"},
		{"/assets/index-abc.js", "public, max-age=31536000, immutable", "text/javascript; charset=utf-8"},
		{"/pwa-192x192.png", "", "image/png"},
	}
	for _, tc := range cases {
		t.Run(tc.path, func(t *testing.T) {
			req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, tc.path, nil)
			rec := httptest.NewRecorder()
			h.ServeHTTP(rec, req)
			if rec.Code != http.StatusOK {
				t.Fatalf("GET %s = %d", tc.path, rec.Code)
			}
			if got := rec.Header().Get("Cache-Control"); got != tc.cacheControl {
				t.Errorf("Cache-Control = %q, quería %q", got, tc.cacheControl)
			}
			if got := rec.Header().Get("Content-Type"); got != tc.contentType {
				t.Errorf("Content-Type = %q, quería %q", got, tc.contentType)
			}
		})
	}
}
