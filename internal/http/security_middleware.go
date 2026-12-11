// Package http — security middleware.
//
// SecurityHeaders aplica una serie de cabeceras defensivas a cada
// respuesta (CSP, X-Frame-Options, Referrer-Policy, Permissions-Policy
// y HSTS opcional). Configurables vía SecurityHeadersConfig.
//
// BodyLimit envuelve el handler en http.MaxBytesHandler con el límite
// dado. Cuando el cuerpo excede el límite, http.MaxBytesHandler hace
// que los reads subsiguientes de r.Body devuelvan *http.MaxBytesError;
// cada handler que lea el body debe usar handlers.IsBodyLimitError
// (errors.As) para responder 413 application/problem+json en lugar de
// propagar como 500 genérico.
//
// Issue #26.
package http

import "net/http"

// SecurityHeadersConfig configura qué cabeceras defensivas aplica el
// middleware. Los ceros son seguros (no aplican); el operador elige.
type SecurityHeadersConfig struct {
	// CSPReportOnly controla si CSP se aplica bloqueando (false) o sólo
	// reportando (true). Útil durante despliegue inicial.
	CSPReportOnly bool
	// HSTSEnabled activa Strict-Transport-Security. Por defecto apagado
	// porque el binario en local corre sobre http://; en prod debe estar
	// detrás de un proxy TLS.
	HSTSEnabled bool
	// ClerkFrontendAPI es el host del Frontend API de Clerk (derivado de la
	// publishable key). Si no está vacío, la CSP autoriza lo que el SDK de
	// Clerk necesita en la SPA (issue #306); vacío, la CSP sigue self-only.
	ClerkFrontendAPI string
}

// buildCSP compone la CSP de la SPA. La base es self-only, sin scripts
// inline, sin objetos y con frame-ancestors 'none'. Con Clerk se añaden las
// fuentes que pide su guía de CSP:
// https://clerk.com/docs/guides/secure/best-practices/csp-headers
//   - script-src / connect-src: el Frontend API (clerk-js y su API), el
//     CAPTCHA de Cloudflare y la protección antifraude *.protect.clerk.com
//     (que sirve en puertos distintos de 443, de ahí el :*).
//   - img-src: avatares de img.clerk.com.
//   - frame-src: el CAPTCHA y protect.clerk.com.
//   - worker-src: clerk-js arranca workers desde blob:.
//   - style-src 'unsafe-inline': los componentes de Clerk inyectan estilos
//     en tiempo de ejecución (CSS-in-JS). Afecta solo a estilos; los
//     scripts inline siguen prohibidos.
func buildCSP(clerkFrontendAPI string) string {
	if clerkFrontendAPI == "" {
		return "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
	}
	fapi := "https://" + clerkFrontendAPI
	return "default-src 'self'" +
		"; script-src 'self' " + fapi + " https://challenges.cloudflare.com https://*.protect.clerk.com" +
		"; style-src 'self' 'unsafe-inline'" +
		"; img-src 'self' data: https://img.clerk.com" +
		"; font-src 'self'" +
		"; connect-src 'self' " + fapi + " https://*.protect.clerk.com:*" +
		"; frame-src https://challenges.cloudflare.com https://*.protect.clerk.com" +
		"; worker-src 'self' blob:" +
		"; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
}

// SecurityHeaders añade cabeceras defensivas a cada respuesta.
// Lista: X-Content-Type-Options, X-Frame-Options, Referrer-Policy,
// Content-Security-Policy (SPA), Permissions-Policy, y HSTS opcional.
func SecurityHeaders(cfg SecurityHeadersConfig) func(http.Handler) http.Handler {
	csp := buildCSP(cfg.ClerkFrontendAPI)
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("X-Content-Type-Options", "nosniff")
			w.Header().Set("X-Frame-Options", "DENY")
			w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
			if cfg.CSPReportOnly {
				w.Header().Set("Content-Security-Policy-Report-Only", csp)
			} else {
				w.Header().Set("Content-Security-Policy", csp)
			}
			w.Header().Set("Permissions-Policy", "camera=(), geolocation=(), microphone=(), payment=()")
			if cfg.HSTSEnabled {
				w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
			}
			next.ServeHTTP(w, r)
		})
	}
}

// BodyLimit aplica http.MaxBytesHandler al handler. Cualquier read
// de r.Body que exceda `maxBytes` devolverá *http.MaxBytesError;
// los handlers deben usar handlers.IsBodyLimitError para responder
// 413. Esta función es el wrapper global — la traducción a 413 es
// responsabilidad del handler (issue #26).
func BodyLimit(maxBytes int64) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.MaxBytesHandler(next, maxBytes)
	}
}
