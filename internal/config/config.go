// Package config gestiona la configuración central de la aplicación,
// leyendo variables de entorno y validando los valores requeridos.
package config

import (
	"encoding/base64"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"

	"github.com/fgjcarlos/ghamusinos/internal/db"
)

// SecurityHeadersConfig configura las cabeceras defensivas aplicadas por
// internal/http.SecurityHeaders. Issue #26.
type SecurityHeadersConfig struct {
	// HSTSEnabled activa Strict-Transport-Security. Apagado por defecto
	// (binario corre sobre http en local); activar detrás de un proxy TLS.
	HSTSEnabled bool
	// CSPReportOnly aplica CSP en modo report-only (monitorizar sin
	// romper durante despliegue inicial).
	CSPReportOnly bool
}

// Config contiene toda la configuración de la aplicación.
type Config struct {
	// Env es el entorno de ejecución: "development", "production", etc.
	Env string
	// Port es el puerto TCP en el que escucha el servidor HTTP.
	Port string
	// DatabaseURL es la cadena de conexión a PostgreSQL (obligatoria).
	DatabaseURL string
	// Pool contiene los parámetros de tuning de pgxpool.
	Pool db.PoolConfig
	// ClerkJWKSURL es la URL del endpoint JWKS para verificar firmas JWT de Clerk (obligatoria).
	ClerkJWKSURL string
	// ClerkIssuer es el emisor esperado del claim 'iss' en Clerk JWTs (obligatorio).
	// Validar el emisor es la única forma de impedir que un token firmado por
	// una clave del JWKS configurado entre sin pertenecer al tenant. Issue #167.
	ClerkIssuer string
	// ClerkAudience es el valor esperado del claim 'aud' en Clerk JWTs (opcional).
	ClerkAudience string
	// ClerkPublishableKey es la clave pública (pk_test_… / pk_live_…) con la
	// que la SPA arranca el SDK de Clerk (issue #306). Se sirve en tiempo de
	// ejecución por GET /api/config, así que el mismo binario vale para
	// cualquier entorno. Opcional: sin ella la SPA avisa de que falta.
	ClerkPublishableKey string
	// ClerkFrontendAPI es el host del Frontend API de Clerk, derivado de
	// ClerkPublishableKey (vacío si no hay clave). La CSP lo autoriza para
	// cargar clerk-js y hablar con Clerk.
	ClerkFrontendAPI string
	// FrontendURL es la URL base del frontend para redirecciones OAuth (default http://localhost:5173).
	FrontendURL string
	// TrustedProxies lista de CIDRs de proxies de confianza para parsear
	// X-Forwarded-For. Si está vacía, NO se monta el middleware de IP real
	// y los logs usan r.RemoteAddr (fail-closed). Configurar con
	// TRUSTED_PROXIES="10.0.0.0/8,172.16.0.0/12" en despliegues detrás
	// de un reverse proxy conocido. Issue #64.
	TrustedProxies []string
	Security       SecurityHeadersConfig
	// MaxBodyBytes es el límite global del cuerpo HTTP en bytes (default
	// 10 MiB = 10<<20). Configurar con MAX_BODY_BYTES. Issue #26.
	MaxBodyBytes int64
	// Strava contiene la configuración de la integración con Strava
	// (fase 1.2, issue #14). Es nil si las variables de entorno no
	// están definidas; en ese caso los handlers OAuth no se montan.
	Strava *StravaConfig
	// AuthDisabled desactiva Clerk + invite gate en /api/* y en su lugar
	// inyecta un usuario sintético ("dev@local"). SOLO desarrollo local;
	// el router loguea un warning explícito al arrancar si está activo.
	// Variable de entorno: AUTH_DISABLED=true|1|yes (cualquier valor
	// distinto se trata como false). Default: false.
	AuthDisabled bool
	// AI contiene la configuración global de la IA opcional (fase 1.5,
	// issue #17). Nunca es nil: una IA mal configurada no impide el
	// arranque, deja la IA en estado "unavailable" y un aviso por cada
	// problema encontrado (S7).
	AI AIConfig
	// Reports contiene el cron de reportes (fase 2.4, issue #319).
	Reports ReportsConfig
}

// ReportsConfig configura el cron de reportes (fase 2.4, issue #319).
//
// Variables de entorno:
//   - REPORTS_SCHEDULE_ENABLED: registra el job periódico de fan-out
//     ("true" enciende; cualquier otro valor lo apaga). Por defecto true.
//   - REPORTS_SCHEDULE_INTERVAL: intervalo entre fan-outs, en formato Go
//     ("1h", "30m"). Por defecto 1h; debe ser > 0 con el cron activo.
//
// River v0.51 no tiene expresiones cron, así que la periodicidad es un
// intervalo fijo.
type ReportsConfig struct {
	// ScheduleEnabled registra el job periódico (REPORTS_SCHEDULE_ENABLED).
	ScheduleEnabled bool
	// ScheduleInterval es el intervalo entre fan-outs
	// (REPORTS_SCHEDULE_INTERVAL).
	ScheduleInterval time.Duration
}

// DefaultReportScheduleInterval es la periodicidad por defecto del cron de
// reportes (REPORTS_SCHEDULE_INTERVAL).
const DefaultReportScheduleInterval = time.Hour

// ─────────────────────────────────────────────────────────────────────────
// AI config (fase 1.5 · issue #17)
// ─────────────────────────────────────────────────────────────────────────

// Nombres canónicos de proveedor (ADR 0002). El dominio nunca depende
// del proveedor concreto: sólo la configuración elige uno.
const (
	// AIProviderOpenAI es el primer proveedor soportado (ADR 0002).
	AIProviderOpenAI = "openai"
	// AIProviderClaude es el segundo proveedor soportado (ADR 0002).
	AIProviderClaude = "claude"
	// AIProviderOpenRouter es el tercer proveedor soportado (ADR 0002).
	AIProviderOpenRouter = "openrouter"
)

// Estados de la IA que el resto de la aplicación puede leer.
const (
	// AIStatusDisabled: el flag global AI_ENABLED está apagado. No sale
	// ningún dato del sistema y no hace falta ninguna credencial.
	AIStatusDisabled = "disabled"
	// AIStatusUnavailable: el flag está encendido pero la configuración
	// no permite analizar (proveedor inválido o credencial ausente).
	AIStatusUnavailable = "unavailable"
	// AIStatusReady: la IA está habilitada y configurada.
	AIStatusReady = "ready"
)

// Valores por defecto y límites de la IA.
const (
	// DefaultAITimeout es el timeout por defecto de una llamada al
	// proveedor (AI_TIMEOUT).
	DefaultAITimeout = 30 * time.Second
	// DefaultAIMaxRetries es el número de reintentos por defecto
	// (AI_MAX_RETRIES).
	DefaultAIMaxRetries = 3
	// MaxAIMaxRetries es el tope de reintentos (AI_MAX_RETRIES).
	MaxAIMaxRetries = 10
)

// aiProviderKeyEnv mapea cada proveedor a la variable de entorno que
// guarda su credencial. Cada proveedor tiene la suya y sólo se lee la
// del proveedor seleccionado: las claves de los demás proveedores no
// entran nunca en la configuración en memoria.
var aiProviderKeyEnv = map[string]string{
	AIProviderOpenAI:     "AI_OPENAI_API_KEY",
	AIProviderClaude:     "AI_CLAUDE_API_KEY",
	AIProviderOpenRouter: "AI_OPENROUTER_API_KEY",
}

// aiProviderNames lista los proveedores admitidos (para los avisos).
var aiProviderNames = []string{AIProviderOpenAI, AIProviderClaude, AIProviderOpenRouter}

// AIConfig agrupa la configuración global de la IA opcional.
//
// La IA es opcional y nunca es crítica: una configuración inválida no
// impide que la aplicación arranque (S7). Cada problema encontrado deja
// un aviso y deja la IA en estado "unavailable" (AIStatusUnavailable),
// de modo que el producto determinista sigue funcionando igual.
//
// Variables de entorno:
//   - AI_ENABLED: feature flag global. Apagado por defecto. Acepta
//     "1", "true", "yes", "on" (cualquier otro valor se trata como
//     false).
//   - AI_PROVIDER: proveedor seleccionado: openai, claude u openrouter.
//   - AI_MODEL: modelo pedido al proveedor. Vacío significa "el modelo
//     por defecto del adaptador".
//   - AI_OPENAI_API_KEY, AI_CLAUDE_API_KEY, AI_OPENROUTER_API_KEY:
//     credenciales, una por proveedor. Sólo es necesaria la del
//     proveedor seleccionado, y sólo cuando el flag está encendido.
//   - AI_TIMEOUT: timeout por llamada (formato Go, p. ej. "30s").
//   - AI_MAX_RETRIES: reintentos acotados (0..10).
type AIConfig struct {
	// Enabled es el feature flag global (AI_ENABLED). Apagado por
	// defecto: sin él no sale ningún dato del sistema.
	Enabled bool
	// Available indica que la IA puede usarse: flag encendido,
	// proveedor válido y credencial del proveedor presente.
	Available bool
	// Provider es el proveedor seleccionado (AI_PROVIDER), normalizado
	// a minúsculas. Vacío si no hay un proveedor válido configurado.
	Provider string
	// Model es el modelo pedido al proveedor (AI_MODEL). Vacío
	// significa "el modelo por defecto del adaptador".
	Model string
	// APIKey es la credencial del proveedor seleccionado. Nunca se
	// registra ni se devuelve en una respuesta HTTP.
	APIKey string
	// Timeout es el timeout de una llamada al proveedor (AI_TIMEOUT).
	Timeout time.Duration
	// MaxRetries es el número de reintentos acotados (AI_MAX_RETRIES).
	MaxRetries int
	// UnavailableReason explica por qué la IA no está disponible. Vacío
	// cuando sí lo está. Nunca contiene credenciales.
	UnavailableReason string
	// Warnings recoge los avisos de misconfiguración. Nunca contienen
	// credenciales: sólo nombran variables de entorno.
	Warnings []string
}

// Status devuelve el estado de la IA: AIStatusDisabled, AIStatusUnavailable
// o AIStatusReady.
func (c AIConfig) Status() string {
	if !c.Enabled {
		return AIStatusDisabled
	}
	if !c.Available {
		return AIStatusUnavailable
	}
	return AIStatusReady
}

// LogWarnings registra los avisos de misconfiguración de la IA con el
// logger dado (slog.Default si es nil). Los avisos sólo nombran
// variables de entorno, así que nunca filtran una credencial.
func (c AIConfig) LogWarnings(logger *slog.Logger) {
	if logger == nil {
		logger = slog.Default()
	}
	for _, w := range c.Warnings {
		logger.Warn(w)
	}
}

// warn añade un aviso de misconfiguración de la IA.
func (c *AIConfig) warn(msg string) {
	c.Warnings = append(c.Warnings, "config: "+msg)
}

// warnf añade un aviso de misconfiguración de la IA con formato.
func (c *AIConfig) warnf(format string, args ...any) {
	c.warn(fmt.Sprintf(format, args...))
}

// StravaConfig agrupa las credenciales de la app Strava global (ADR 0001)
// y la clave AES-256-GCM usada para cifrar los tokens persistidos.
//
// Los tokens de Strava (STRAVA_CLIENT_ID / SECRET) son obligatorios para
// que la integración funcione. STRAVA_REDIRECT_URL debe coincidir con la
// URL configurada en la app de Strava. STRAVA_CIPHER_KEY es la clave
// AES-256 (32 bytes) codificada en base64 estándar.
// STRAVA_WEBHOOK_VERIFY_TOKEN authenticates Strava's subscription handshake.
// STRAVA_BACKFILL_DAYS es el número de días atrás para la sincronización inicial
// (default 42, aproximadamente 6 semanas).
type StravaConfig struct {
	ClientID           string
	ClientSecret       string
	RedirectURL        string
	Scopes             string
	CipherKey          []byte
	WebhookVerifyToken string
	BackfillDays       int
}

// Load lee las variables de entorno y devuelve un Config validado.
// En entorno de desarrollo intenta cargar el fichero .env de forma
// best-effort (lo ignora si no existe).
func Load() (*Config, error) {
	// Carga .env de forma best-effort en desarrollo (antes de leer las vars).
	env := os.Getenv("ENV")
	if env == "" {
		env = "development"
	}
	if env == "development" {
		_ = godotenv.Load() // ignora el error si .env no existe
	}

	defaults := db.DefaultPoolConfig()

	pool, err := loadPoolConfig(defaults)
	if err != nil {
		return nil, err
	}
	if err := validatePool(pool); err != nil {
		return nil, err
	}

	cfg := &Config{
		Env:                 getEnv("ENV", "development"),
		Port:                getEnv("PORT", "8080"), // validado abajo: debe ser entero positivo
		DatabaseURL:         os.Getenv("DATABASE_URL"),
		Pool:                pool,
		ClerkJWKSURL:        os.Getenv("CLERK_JWKS_URL"),
		ClerkIssuer:         os.Getenv("CLERK_ISSUER"),
		ClerkAudience:       getEnv("CLERK_AUDIENCE", ""),
		ClerkPublishableKey: strings.TrimSpace(os.Getenv("CLERK_PUBLISHABLE_KEY")),
		FrontendURL:         getEnv("FRONTEND_URL", "http://localhost:5173"),
		TrustedProxies:      parseTrustedProxies(os.Getenv("TRUSTED_PROXIES")),
		Security: SecurityHeadersConfig{
			HSTSEnabled:   getEnv("SECURITY_HSTS_ENABLED", "") == "true",
			CSPReportOnly: getEnv("SECURITY_CSP_REPORT_ONLY", "") == "true",
		},
		MaxBodyBytes: parseMaxBodyBytes(os.Getenv("MAX_BODY_BYTES")),
		AuthDisabled: parseBool(os.Getenv("AUTH_DISABLED")),
	}

	if cfg.DatabaseURL == "" {
		return nil, errors.New("config: DATABASE_URL es obligatoria y está vacía")
	}
	if cfg.ClerkJWKSURL == "" {
		return nil, errors.New("config: CLERK_JWKS_URL es obligatoria y está vacía")
	}
	if cfg.ClerkIssuer == "" {
		return nil, errors.New("config: CLERK_ISSUER es obligatoria y está vacía")
	}
	if cfg.ClerkPublishableKey != "" {
		host, err := ClerkFrontendAPIHost(cfg.ClerkPublishableKey)
		if err != nil {
			return nil, err
		}
		cfg.ClerkFrontendAPI = host
	}
	// PORT debe ser un entero válido entre 1 y 65535 (issue #34).
	// Sin esta validación, PORT="abc" pasaba sin error y luego fallaba
	// al levantar el http.Server con un mensaje menos claro.
	if _, err := strconv.Atoi(cfg.Port); err != nil {
		return nil, fmt.Errorf("config: PORT %q no es un entero válido: %w", cfg.Port, err)
	}
	portNum, _ := strconv.Atoi(cfg.Port)
	if portNum < 1 || portNum > 65535 {
		return nil, fmt.Errorf("config: PORT=%d fuera de rango (1-65535)", portNum)
	}

	strava, err := loadStravaConfig()
	if err != nil {
		return nil, err
	}
	cfg.Strava = strava

	// El cron de reportes (fase 2.4, #319) está activo por defecto; el
	// intervalo sólo se valida cuando va a usarse.
	cfg.Reports = ReportsConfig{
		ScheduleEnabled:  parseBool(getEnv("REPORTS_SCHEDULE_ENABLED", "true")),
		ScheduleInterval: DefaultReportScheduleInterval,
	}
	if cfg.Reports.ScheduleEnabled {
		interval, err := getEnvDuration("REPORTS_SCHEDULE_INTERVAL", DefaultReportScheduleInterval)
		if err != nil {
			return nil, err
		}
		// River rechaza ByPeriod menor a un segundo al encolar; se valida aquí
		// para que el error salga al arrancar y no en cada fan-out.
		if interval < time.Second {
			return nil, fmt.Errorf("config: REPORTS_SCHEDULE_INTERVAL=%s debe ser >= 1s con el cron de reportes activo", interval)
		}
		cfg.Reports.ScheduleInterval = interval
	}

	// La IA es opcional: su configuración nunca puede impedir el
	// arranque. loadAIConfig no devuelve error; una IA mal configurada
	// deja avisos y el estado "unavailable" (S7).
	cfg.AI = loadAIConfig()

	return cfg, nil
}

// loadAIConfig lee la configuración global de la IA.
//
// No devuelve error nunca: una IA mal configurada no puede impedir que
// la aplicación arranque (S7). Cada problema encontrado deja un aviso y
// deja la IA en estado "unavailable" (AIStatusUnavailable), de modo que
// el producto determinista sigue funcionando igual.
//
// Con el flag global apagado no se lee ninguna credencial: no hace
// falta ninguna y no se envía nada a ninguna parte.
func loadAIConfig() AIConfig {
	cfg := AIConfig{
		Timeout:    DefaultAITimeout,
		MaxRetries: DefaultAIMaxRetries,
	}

	// Los límites no llevan secretos: se validan siempre, para que un
	// error tipográfico se vea ya con la IA apagada.
	if d, err := getEnvDuration("AI_TIMEOUT", DefaultAITimeout); err != nil {
		cfg.warnf("AI_TIMEOUT no es una duración válida (espera formato Go, e.g. 30s); se usa el valor por defecto %s", DefaultAITimeout)
	} else if d <= 0 {
		cfg.warnf("AI_TIMEOUT debe ser > 0; se usa el valor por defecto %s", DefaultAITimeout)
	} else {
		cfg.Timeout = d
	}

	if n, err := getEnvInt32("AI_MAX_RETRIES", DefaultAIMaxRetries); err != nil {
		cfg.warnf("AI_MAX_RETRIES no es un entero válido; se usa el valor por defecto %d", DefaultAIMaxRetries)
	} else if n < 0 {
		cfg.warnf("AI_MAX_RETRIES debe ser >= 0; se usa el valor por defecto %d", DefaultAIMaxRetries)
	} else if int(n) > MaxAIMaxRetries {
		cfg.warnf("AI_MAX_RETRIES=%d fuera de rango (0..%d); se usa %d", n, MaxAIMaxRetries, MaxAIMaxRetries)
		cfg.MaxRetries = MaxAIMaxRetries
	} else {
		cfg.MaxRetries = int(n)
	}

	cfg.Enabled = parseBool(os.Getenv("AI_ENABLED"))
	if !cfg.Enabled {
		cfg.UnavailableReason = "la IA está desactivada por el flag global AI_ENABLED"
		return cfg
	}

	provider := strings.ToLower(strings.TrimSpace(os.Getenv("AI_PROVIDER")))
	switch provider {
	case AIProviderOpenAI, AIProviderClaude, AIProviderOpenRouter:
		cfg.Provider = provider
	case "":
		cfg.warnf("AI_PROVIDER no está configurado; la IA queda no disponible (proveedores admitidos: %s)", strings.Join(aiProviderNames, ", "))
	default:
		cfg.warnf("AI_PROVIDER=%q no es un proveedor admitido (proveedores admitidos: %s); la IA queda no disponible", provider, strings.Join(aiProviderNames, ", "))
	}

	cfg.Model = strings.TrimSpace(os.Getenv("AI_MODEL"))

	if cfg.Provider == "" {
		cfg.UnavailableReason = "no hay un proveedor de IA válido configurado"
		return cfg
	}

	// El modelo se configura siempre por entorno (ADR 0002). No se asume
	// ningún modelo por defecto: un nombre inventado fallaría en la
	// llamada al proveedor, así que la IA queda no disponible y el
	// producto determinista sigue igual.
	if cfg.Model == "" {
		cfg.warn("AI_MODEL no está configurado; la IA queda no disponible (no se asumen modelos por defecto)")
		cfg.UnavailableReason = "no hay un modelo de IA configurado"
		return cfg
	}

	// Sólo se lee la credencial del proveedor seleccionado: las claves de
	// los demás proveedores no se cargan en memoria.
	keyEnv := aiProviderKeyEnv[cfg.Provider]
	key := strings.TrimSpace(os.Getenv(keyEnv))
	if key == "" {
		cfg.warnf("falta la credencial %s del proveedor %s; la IA queda no disponible", keyEnv, cfg.Provider)
		cfg.UnavailableReason = "falta la credencial del proveedor de IA seleccionado"
		return cfg
	}

	cfg.APIKey = key
	cfg.Available = true
	return cfg
}

// loadStravaConfig lee las variables de Strava. Devuelve nil si la
// integración no está configurada (faltan CLIENT_ID o CLIENT_SECRET).
// Devuelve error solo si las variables están definidas pero malformadas
// (cipher key con base64 inválido, longitud incorrecta, etc.).
func loadStravaConfig() (*StravaConfig, error) {
	id := os.Getenv("STRAVA_CLIENT_ID")
	secret := os.Getenv("STRAVA_CLIENT_SECRET")
	if id == "" || secret == "" {
		return nil, nil
	}

	cipherB64 := os.Getenv("STRAVA_CIPHER_KEY")
	if cipherB64 == "" {
		return nil, errors.New("config: STRAVA_CIPHER_KEY es obligatoria cuando STRAVA_CLIENT_ID/SECRET están definidas")
	}
	key, err := base64.StdEncoding.DecodeString(cipherB64)
	if err != nil {
		return nil, fmt.Errorf("config: STRAVA_CIPHER_KEY no es base64 válido: %w", err)
	}
	if len(key) != 32 {
		return nil, fmt.Errorf("config: STRAVA_CIPHER_KEY debe decodificar a 32 bytes (AES-256), got %d", len(key))
	}

	webhookVerifyToken := os.Getenv("STRAVA_WEBHOOK_VERIFY_TOKEN")
	if webhookVerifyToken == "" {
		return nil, errors.New("config: STRAVA_WEBHOOK_VERIFY_TOKEN es obligatoria cuando STRAVA_CLIENT_ID/SECRET están definidas")
	}

	backfillDays, err := getEnvInt32("STRAVA_BACKFILL_DAYS", 42)
	if err != nil {
		return nil, fmt.Errorf("config: STRAVA_BACKFILL_DAYS parsing error: %w", err)
	}

	return &StravaConfig{
		ClientID:           id,
		ClientSecret:       secret,
		RedirectURL:        os.Getenv("STRAVA_REDIRECT_URL"),
		Scopes:             getEnv("STRAVA_SCOPES", "read,activity:read"),
		CipherKey:          key,
		WebhookVerifyToken: webhookVerifyToken,
		BackfillDays:       int(backfillDays),
	}, nil
}

// validatePool comprueba que los valores del pool son consistentes.
// Errores aquí son fatales porque un pool mal configurado es peor que
// no arrancar: puede colgarse en ConnectTimeout o rechazar trabajo.
func validatePool(p db.PoolConfig) error {
	if p.MaxConns <= 0 {
		return errors.New("config: DB_POOL_MAX_CONNS debe ser > 0")
	}
	if p.MinConns < 0 {
		return errors.New("config: DB_POOL_MIN_CONNS debe ser >= 0")
	}
	if p.MinConns > p.MaxConns {
		return fmt.Errorf("config: DB_POOL_MIN_CONNS (%d) no puede ser mayor que DB_POOL_MAX_CONNS (%d)", p.MinConns, p.MaxConns)
	}
	if p.ConnectTimeout <= 0 {
		return errors.New("config: DB_POOL_CONNECT_TIMEOUT debe ser > 0 (ej: 5s)")
	}
	if p.MaxConnLifetime < 0 {
		return errors.New("config: DB_POOL_MAX_CONN_LIFETIME debe ser >= 0")
	}
	if p.MaxConnIdleTime < 0 {
		return errors.New("config: DB_POOL_MAX_CONN_IDLE_TIME debe ser >= 0")
	}
	if p.HealthCheckPeriod < 0 {
		return errors.New("config: DB_POOL_HEALTH_CHECK_PERIOD debe ser >= 0")
	}
	return nil
}

// getEnv devuelve el valor de la variable de entorno key, o defaultVal si
// la variable no está definida o está vacía.
func getEnv(key, defaultVal string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return defaultVal
}

// loadPoolConfig lee los parámetros del pool desde variables de entorno
// usando defaults como fallback. Si una variable está definida pero
// mal formada, devuelve un error claro (en vez de aplicar el default o
// devolver 0, que daría mensajes de validación confusos).
func loadPoolConfig(defaults db.PoolConfig) (db.PoolConfig, error) {
	maxConns, err := getEnvInt32("DB_POOL_MAX_CONNS", defaults.MaxConns)
	if err != nil {
		return db.PoolConfig{}, err
	}
	minConns, err := getEnvInt32("DB_POOL_MIN_CONNS", defaults.MinConns)
	if err != nil {
		return db.PoolConfig{}, err
	}
	maxConnLifetime, err := getEnvDuration("DB_POOL_MAX_CONN_LIFETIME", defaults.MaxConnLifetime)
	if err != nil {
		return db.PoolConfig{}, err
	}
	maxConnIdleTime, err := getEnvDuration("DB_POOL_MAX_CONN_IDLE_TIME", defaults.MaxConnIdleTime)
	if err != nil {
		return db.PoolConfig{}, err
	}
	connectTimeout, err := getEnvDuration("DB_POOL_CONNECT_TIMEOUT", defaults.ConnectTimeout)
	if err != nil {
		return db.PoolConfig{}, err
	}
	healthCheckPeriod, err := getEnvDuration("DB_POOL_HEALTH_CHECK_PERIOD", defaults.HealthCheckPeriod)
	if err != nil {
		return db.PoolConfig{}, err
	}
	return db.PoolConfig{
		MaxConns:          maxConns,
		MinConns:          minConns,
		MaxConnLifetime:   maxConnLifetime,
		MaxConnIdleTime:   maxConnIdleTime,
		ConnectTimeout:    connectTimeout,
		HealthCheckPeriod: healthCheckPeriod,
	}, nil
}

// getEnvInt32 devuelve el valor entero de key, o defaultVal si está
// vacía. Si está definida pero no parsea, devuelve un error con el
// nombre de la variable y el valor recibido.
func getEnvInt32(key string, defaultVal int32) (int32, error) {
	v := os.Getenv(key)
	if v == "" {
		return defaultVal, nil
	}
	n, err := strconv.ParseInt(v, 10, 32)
	if err != nil {
		return 0, fmt.Errorf("config: %s=%q no es un entero válido: %w", key, v, err)
	}
	return int32(n), nil
}

// getEnvDuration devuelve la duración de key, o defaultVal si está
// vacía. Acepta el formato de time.ParseDuration (e.g. "5s", "1h30m",
// "500ms").
func getEnvDuration(key string, defaultVal time.Duration) (time.Duration, error) {
	v := os.Getenv(key)
	if v == "" {
		return defaultVal, nil
	}
	d, err := time.ParseDuration(v)
	if err != nil {
		return 0, fmt.Errorf("config: %s=%q no es una duración válida (espera formato Go, e.g. 5s, 1h30m): %w", key, v, err)
	}
	return d, nil
}

// parseTrustedProxies lee la lista de CIDRs separados por coma. Devuelve
// slice vacío si la variable está vacía (fail-closed: sin proxies de
// confianza declarados, no se monta el middleware XFF). Espacios
// alrededor de cada CIDR se trimean. Issue #64.
func parseTrustedProxies(raw string) []string {
	if raw == "" {
		return nil
	}
	parts := strings.Split(raw, ",")
	out := make([]string, 0, len(parts))
	for _, p := range parts {
		if p = strings.TrimSpace(p); p != "" {
			out = append(out, p)
		}
	}
	return out
}

// parseMaxBodyBytes lee MAX_BODY_BYTES como entero (bytes). Vacío o
// valor no numérico → default 10 MiB (10<<20). Issue #26.
func parseMaxBodyBytes(raw string) int64 {
	const defaultBytes = 10 << 20 // 10 MiB
	if raw == "" {
		return defaultBytes
	}
	n, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || n <= 0 {
		return defaultBytes
	}
	return n
}

// parseBool acepta "1", "true", "yes", "on" (case-insensitive). Vacío o
// cualquier otro valor → false. Usado para flags opt-in como AUTH_DISABLED.
func parseBool(raw string) bool {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "1", "true", "yes", "on":
		return true
	}
	return false
}

// ClerkFrontendAPIHost extrae el host del Frontend API de Clerk de una
// publishable key. El formato es `pk_test_` o `pk_live_` seguido del host
// en base64 terminado en `$` (p. ej. "clerk.example.com$"). El host se
// valida porque acaba dentro de la cabecera CSP.
func ClerkFrontendAPIHost(key string) (string, error) {
	var encoded string
	switch {
	case strings.HasPrefix(key, "pk_test_"):
		encoded = strings.TrimPrefix(key, "pk_test_")
	case strings.HasPrefix(key, "pk_live_"):
		encoded = strings.TrimPrefix(key, "pk_live_")
	default:
		return "", errors.New("config: CLERK_PUBLISHABLE_KEY debe empezar por pk_test_ o pk_live_")
	}
	raw, err := base64.RawStdEncoding.DecodeString(strings.TrimRight(encoded, "="))
	if err != nil {
		return "", fmt.Errorf("config: CLERK_PUBLISHABLE_KEY no es base64 válido: %w", err)
	}
	host, ok := strings.CutSuffix(string(raw), "$")
	if !ok || !validHost(host) {
		return "", errors.New("config: CLERK_PUBLISHABLE_KEY no contiene un host de Clerk válido")
	}
	return host, nil
}

// validHost acepta nombres DNS con al menos un punto: letras, dígitos,
// guiones y puntos, sin etiquetas vacías.
func validHost(host string) bool {
	if len(host) == 0 || len(host) > 253 || !strings.Contains(host, ".") {
		return false
	}
	for _, label := range strings.Split(host, ".") {
		if label == "" || len(label) > 63 || strings.HasPrefix(label, "-") || strings.HasSuffix(label, "-") {
			return false
		}
		for _, c := range label {
			alnum := c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9'
			if !alnum && c != '-' {
				return false
			}
		}
	}
	return true
}
