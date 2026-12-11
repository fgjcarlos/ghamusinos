// Package frontend embebe los assets compilados de la SPA React y expone
// un http.Handler que los sirve con fallback a index.html para rutas cliente.
package frontend

import (
	"embed"
	"io/fs"
	"net/http"
	"strings"
)

//go:embed all:dist
var dist embed.FS

// Handler devuelve un http.Handler que sirve la SPA embebida.
// Si el build de Vite no se ha ejecutado aún, devuelve 503 con instrucciones.
func Handler() http.Handler {
	sub, err := fs.Sub(dist, "dist")
	if err != nil {
		// Nunca debería ocurrir: "dist" siempre existe (al menos el .gitkeep).
		return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			http.Error(w, "frontend no construido: ejecuta `make web-build`", http.StatusServiceUnavailable)
		})
	}
	return NewSPAHandler(sub)
}

// NewSPAHandler crea un handler que sirve ficheros estáticos desde fsys y
// hace fallback a index.html para cualquier ruta no encontrada (SPA routing).
//
// Si index.html NO existe en fsys (estado placeholder sin build), devuelve
// 503 con un mensaje claro para el desarrollador.
func NewSPAHandler(fsys fs.FS) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Limpiamos la ruta de posibles dobles barras, etc.
		path := r.URL.Path
		if path == "" || path == "/" {
			path = "index.html"
		} else {
			// Elimina la barra inicial para buscar dentro del FS.
			if len(path) > 0 && path[0] == '/' {
				path = path[1:]
			}
		}

		// Intentamos abrir el fichero pedido.
		f, err := fsys.Open(path)
		if err == nil {
			setCacheHeaders(w, path)
			// El fichero existe: lo servimos con http.FileServer.
			// Ignoramos el error de Close: el descriptor se libera al
			// terminar la respuesta y no afecta a la lógica del handler.
			_ = f.Close()
			fileServer := http.FileServer(http.FS(fsys))
			fileServer.ServeHTTP(w, r)
			return
		}

		// El fichero no existe: fallback a index.html (SPA routing).
		index, err := fsys.Open("index.html")
		if err != nil {
			// Sin index.html: build no ejecutado.
			http.Error(w, "frontend no construido: ejecuta `make web-build`", http.StatusServiceUnavailable)
			return
		}
		// Ignoramos el error de Close: el descriptor se libera al servir
		// el fichero y no afecta a la respuesta del handler.
		_ = index.Close()

		// Servimos index.html manteniendo el status 200.
		setCacheHeaders(w, "index.html")
		r2 := r.Clone(r.Context())
		r2.URL.Path = "/"
		http.FileServer(http.FS(fsys)).ServeHTTP(w, r2)
	})
}

// setCacheHeaders fija la caché HTTP de cada fichero de la SPA (issue #368).
//
//   - assets/: los nombra Vite con hash de contenido, así que son inmutables.
//   - index.html, sw.js, registerSW.js y manifest.webmanifest: no-cache
//     (revalidar siempre). Si el navegador guardara un sw.js viejo, la PWA
//     instalada no vería nunca un despliegue nuevo.
//   - manifest.webmanifest lleva su tipo MIME, que Go no conoce.
//   - El resto (iconos, fuentes) usa la caché por defecto del navegador.
func setCacheHeaders(w http.ResponseWriter, path string) {
	switch {
	case strings.HasPrefix(path, "assets/"):
		w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	case path == "index.html", path == "sw.js", path == "registerSW.js":
		w.Header().Set("Cache-Control", "no-cache")
	case path == "manifest.webmanifest":
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Content-Type", "application/manifest+json")
	}
}
