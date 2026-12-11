// Package http construye el router HTTP y el middleware base del servidor.
package http

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/google/uuid"

	"github.com/fgjcarlos/ghamusinos/internal/auth"
	"github.com/fgjcarlos/ghamusinos/internal/blocks"
	"github.com/fgjcarlos/ghamusinos/internal/config"
	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/frontend"
	"github.com/fgjcarlos/ghamusinos/internal/gpx"
	"github.com/fgjcarlos/ghamusinos/internal/http/handlers"
	"github.com/fgjcarlos/ghamusinos/internal/jobs"
	"github.com/fgjcarlos/ghamusinos/internal/races"
	"github.com/fgjcarlos/ghamusinos/internal/reports"
	"github.com/fgjcarlos/ghamusinos/internal/strava"
	"github.com/fgjcarlos/ghamusinos/internal/terrain"
	"github.com/fgjcarlos/ghamusinos/internal/weather"
	"github.com/fgjcarlos/ghamusinos/internal/workouts"
)

// Server agrupa las dependencias inyectadas necesarias para construir el router.
// Se amplía con nuevas dependencias (queries SQLC, etc.) sin modificar la firma
// de construcción de cada handler.
type Server struct {
	pool    handlers.DBPinger
	queries sqlc.Querier
	cfg     *config.Config
	// Strava (opcional, fase 1.2 issue #14): si se setea, monta los
	// handlers OAuth bajo /api/v1/strava/* después del middleware de auth.
	stravaClient    *strava.Client
	stravaStore     strava.TokenStore
	stravaCipherKey []byte
	// stravaEnqueuer encola el job de backfill tras un OAuth exitoso.
	// AUD-04 AC: "Conectar Strava encola un ImportStravaArgs". El seam
	// lo provee app.Run; aquí lo aceptamos como interfaz para mantener
	// la dirección del grafo (strava no importa jobs).
	stravaEnqueuer strava.RiverEnqueuer
	// Webhook store (optional, phase 1.2 issue #86). Routes are mounted before
	// authentication because Strava calls them directly.
	webhookStore strava.ActivityEventStore
	// InvitePromoter (issue #168): performs the atomic
	// MarkInviteAccepted + UpdateUserInviteStatus pair when a pending user
	// presents a valid invite. Required whenever /api/* is mounted with the
	// invite gate; nil-safe when AUTH_DISABLED bypasses Clerk and the gate.
	invitePromoter auth.InvitePromoter
	// GPX Lab dependencies are optional so focused router tests and commands that
	// do not initialize the feature keep their existing construction path.
	gpxStore         gpx.GPXStore
	gpxParser        gpx.GPXParser
	gpxValidator     gpx.GPXValidator
	gpxAnalyzer      gpx.GPXAnalyzer
	gpxClimbDetector gpx.ClimbDetector
	gpxRiskDetector  gpx.RiskZoneDetector
	gpxTypeDetector  gpx.TrackTypeDetector
	gpxHasher        gpx.GPXHasher
	workoutStore     *workouts.Store
	raceStore        *races.Store
	blockStore       *blocks.Store
	reportStore      *reports.Store
	// tokenStore backs /api/v1/me/tokens and mcpHandler serves /mcp
	// (ADR 0005, issue #372). Both are optional.
	tokenStore handlers.TokenStore
	mcpHandler http.Handler
	// riverInserter is the River subset needed by POST /dashboard/recalc
	// (DA-004, issue #16 PR3). Nil-safe: when nil the recalc handler
	// returns 503 with a clear message instead of panicking (dev stack
	// without River).
	riverInserter jobs.RiverJobInserter
}

// NewServer crea un Server con el pool de base de datos y configuración proporcionados.
// pool puede ser nil en tests sin base de datos; /readyz responderá 503 en ese caso.
func NewServer(pool handlers.DBPinger, queries sqlc.Querier, cfg *config.Config) *Server {
	return &Server{pool: pool, queries: queries, cfg: cfg}
}

// WithStrava cablea los handlers de OAuth Strava al router.
// Se devuelve *Server para fluent chaining. cipherKey debe tener 32 bytes;
// si no, los handlers devolverán error en runtime al primer callback.
// AUD-04: el enqueuer (RiverEnqueuer) lo provee app.Run; si es nil el
// callback no encola el backfill (útil en tests que solo ejercitan el
// intercambio de tokens).
func (s *Server) WithStrava(client *strava.Client, store strava.TokenStore, enqueuer strava.RiverEnqueuer, cipherKey []byte) *Server {
	s.stravaClient = client
	s.stravaStore = store
	s.stravaEnqueuer = enqueuer
	s.stravaCipherKey = cipherKey
	return s
}

// WithWebhooks cablea los handlers de webhooks Strava al router.
// Se devuelve *Server para fluent chaining. El ActivityEventStore maneja
// tanto la encolada de eventos como la encolada de jobs River.
func (s *Server) WithWebhooks(store strava.ActivityEventStore) *Server {
	s.webhookStore = store
	return s
}

// WithInvitePromoter cablea el promotor transaccional de invitaciones
// (issue #168). El middleware InviteGateMiddleware lo necesita para
// promover pending → active atómicamente. nil solo es válido cuando
// AUTH_DISABLED=true salta el invite gate.
func (s *Server) WithInvitePromoter(p auth.InvitePromoter) *Server {
	s.invitePromoter = p
	return s
}

func (s *Server) WithGPX(
	store gpx.GPXStore,
	parser gpx.GPXParser,
	validator gpx.GPXValidator,
	analyzer gpx.GPXAnalyzer,
	climbDetector gpx.ClimbDetector,
	riskDetector gpx.RiskZoneDetector,
	typeDetector gpx.TrackTypeDetector,
	hasher gpx.GPXHasher,
) *Server {
	s.gpxStore = store
	s.gpxParser = parser
	s.gpxValidator = validator
	s.gpxAnalyzer = analyzer
	s.gpxClimbDetector = climbDetector
	s.gpxRiskDetector = riskDetector
	s.gpxTypeDetector = typeDetector
	s.gpxHasher = hasher
	return s
}

// WithRiverInserter wires the River inserter used by POST /dashboard/recalc.
// Returned *Server is for fluent chaining. Pass nil to disable recalc enqueue
// (dev stack without River); the handler responds 503 explicitly.
func (s *Server) WithRiverInserter(inserter jobs.RiverJobInserter) *Server {
	s.riverInserter = inserter
	return s
}

// WithRaces wires race goals to the authenticated API.
func (s *Server) WithRaces(store *races.Store) *Server {
	s.raceStore = store
	return s
}

// WithTokens wires the personal access token endpoints.
func (s *Server) WithTokens(store handlers.TokenStore) *Server {
	s.tokenStore = store
	return s
}

// WithMCP mounts the MCP server at /mcp. The handler authenticates every
// request with a personal access token, never with the Clerk session.
func (s *Server) WithMCP(h http.Handler) *Server {
	s.mcpHandler = h
	return s
}

// WithBlocks wires training blocks to the authenticated API.
func (s *Server) WithBlocks(store *blocks.Store) *Server {
	s.blockStore = store
	return s
}

// WithReports wires report snapshots to the authenticated API. The generate
// route also needs WithRiverInserter: without it the POST answers 503.
func (s *Server) WithReports(store *reports.Store) *Server {
	s.reportStore = store
	return s
}

// WithWorkouts wires planned workouts to the authenticated API.
func (s *Server) WithWorkouts(store *workouts.Store) *Server {
	s.workoutStore = store
	return s
}

// Router construye el handler HTTP con el middleware base y todas las rutas.
//
// Middleware base:
//   - RequestID: identificador de correlación por petición.
//   - RequestIDHeader: propaga el request ID al header de respuesta.
//   - ClientIPFromXFF (opcional): solo si TRUSTED_PROXIES está configurado.
//   - Recoverer: recupera ante panics y devuelve 500 sin tumbar el servidor.
//   - RequestLogger: log de cada petición con estructura JSON.
func (s *Server) Router() http.Handler {
	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(RequestIDHeader)
	// IP del cliente: usa middleware.ClientIPFromXFF si hay proxies de
	// confianza declarados en TRUSTED_PROXIES (CIDRs separados por coma);
	// si no, no monta nada y los logs usan r.RemoteAddr (fail-closed).
	// Reemplaza middleware.RealIP (SA1019: vulnerable a IP spoofing,
	// GHSA-3fxj-6jh8-hvhx). Issue #64.
	if len(s.cfg.TrustedProxies) > 0 {
		r.Use(middleware.ClientIPFromXFF(s.cfg.TrustedProxies...))
	}
	r.Use(middleware.Recoverer)
	r.Use(RequestLogger)
	// Security headers (CSP, X-Frame-Options, Referrer-Policy,
	// Permissions-Policy, HSTS opcional). Issue #26.
	r.Use(SecurityHeaders(SecurityHeadersConfig{
		HSTSEnabled:      s.cfg.Security.HSTSEnabled,
		CSPReportOnly:    s.cfg.Security.CSPReportOnly,
		ClerkFrontendAPI: clerkCSPHost(s.cfg),
	}))
	// Límite global del cuerpo HTTP. Cada handler que lea r.Body debe
	// usar handlers.IsBodyLimitError para responder 413. Issue #26.
	r.Use(BodyLimit(s.cfg.MaxBodyBytes))

	// Liveness: responde sin tocar la base de datos cuando el pinger
	// está disponible (DA-005/DA-006, issue #16 PR3). Sin pinger el
	// handler cae al path "db-down" y responde 503 con `db.ok=false`.
	r.Get("/healthz", handlers.Health(s.pool, s.queries).ServeHTTP)

	// Readiness: refleja el estado real de la base de datos.
	r.Get("/readyz", handlers.Readyz(s.pool))

	// Strava webhooks are public because Strava calls them directly. The GET
	// subscription handshake validates the configured verify token.
	if s.webhookStore != nil && s.cfg.Strava != nil {
		r.Get("/strava/webhook", strava.WebhookChallengeHandler(s.cfg.Strava.WebhookVerifyToken))
		r.Post("/strava/webhook", strava.WebhookHandler(s.webhookStore))
	}

	// Strava OAuth callback (AUD-02, issue #163): también se monta FUERA de /api
	// porque la redirección de Strava es una navegación top-level del navegador,
	// que no envía la cabecera Authorization. El user_id viaja dentro del state
	// firmado (HMAC-SHA256 sobre {uid, nonce, exp}); el handler verifica la
	// firma antes de actuar.
	//
	// AUD-04: tras un intercambio de tokens exitoso el callback encola un
	// ImportStravaArgs (River backfill). El enqueuer lo provee app.go.
	if s.stravaClient != nil && s.stravaStore != nil && s.stravaCipherKey != nil {
		r.Get("/strava/callback", strava.CallbackHandler(
			s.stravaClient, s.stravaStore, s.stravaEnqueuer, s.stravaCipherKey, s.cfg.FrontendURL))
	}

	// Configuración pública de la SPA (issue #306): con qué arrancar el login.
	// Es la única ruta bajo /api sin autenticación, porque la SPA la necesita
	// antes de tener sesión. Solo expone datos públicos (la publishable key
	// de Clerk ya viaja en cualquier página que use Clerk).
	if !s.cfg.AuthDisabled && s.cfg.ClerkPublishableKey == "" {
		slog.Warn("CLERK_PUBLISHABLE_KEY vacía: la SPA no podrá iniciar sesión con Clerk")
	}
	r.Get("/api/config", handlers.AppConfig(s.cfg.AuthDisabled, s.cfg.ClerkPublishableKey).ServeHTTP)

	// MCP server (ADR 0005, issue #372): outside /api so the Clerk middleware
	// never sees it, and /api never accepts a personal access token. The
	// server is stateless, so only POST is mounted: GET (server-initiated
	// stream) and DELETE (session end) get 405, which clients expect.
	if s.mcpHandler != nil {
		r.Post("/mcp", s.mcpHandler.ServeHTTP)
		// Without these, GET /mcp would fall through to the SPA and answer
		// 200 with HTML, which a client opening the event stream misreads.
		mcpOnlyPost := func(w http.ResponseWriter, _ *http.Request) {
			w.Header().Set("Allow", http.MethodPost)
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
		r.Get("/mcp", mcpOnlyPost)
		r.Delete("/mcp", mcpOnlyPost)
	}

	// Grupo de API. TODAS las rutas /api/* están protegidas por autenticación.
	// Las rutas específicas de cada versión (v1, v2, etc.) se definen dentro.
	r.Route("/api", func(r chi.Router) {
		// Wire auth middleware for ALL /api routes
		jwksCache := auth.NewJWKSCache(s.cfg.ClerkJWKSURL, time.Hour)
		validator := auth.NewJWTValidator(jwksCache, s.cfg.ClerkIssuer, s.cfg.ClerkAudience)
		resolver := auth.NewUserResolver(s.queries)

		if s.cfg.AuthDisabled {
			// Bypass Clerk: inyecta un usuario sintético y se salta el
			// invite gate. SOLO desarrollo local — el binario loguea un
			// warning al arrancar si esto está activo.
			slog.Warn("AUTH_DISABLED=true: Clerk y invite gate desactivados, /api/* usa usuario sintético dev@local")
			r.Use(devUserMiddleware())
		} else {
			r.Use(auth.AuthMiddleware(validator))
			r.Use(auth.ResolveMiddleware(resolver))
			r.Use(auth.InviteGateMiddleware(s.queries, s.invitePromoter))
		}

		// v1 API routes
		r.Route("/v1", func(r chi.Router) {
			r.Get("/me", handlers.Me(s.queries).ServeHTTP)
			if s.raceStore != nil {
				handlers.MountRaces(r, s.raceStore)
			}
			if s.blockStore != nil {
				handlers.MountBlocks(r, s.blockStore)
			}
			if s.tokenStore != nil {
				handlers.MountTokens(r, s.tokenStore)
			}
			if s.reportStore != nil {
				handlers.MountReports(r, s.reportStore, s.riverInserter)
			}
			if s.workoutStore != nil {
				r.Post("/workouts", handlers.CreateWorkout(s.workoutStore).ServeHTTP)
				r.Get("/workouts", handlers.ListWorkouts(s.workoutStore).ServeHTTP)
				r.Get("/workouts/calendar-activities", handlers.CalendarActivities(s.workoutStore).ServeHTTP)
				r.Get("/workouts/compare", handlers.CompareWorkouts(s.workoutStore).ServeHTTP)
				r.Get("/workouts/{id}", handlers.GetWorkout(s.workoutStore).ServeHTTP)
				r.Patch("/workouts/{id}", handlers.PatchWorkout(s.workoutStore).ServeHTTP)
				r.Delete("/workouts/{id}", handlers.DeleteWorkout(s.workoutStore).ServeHTTP)
				r.Put("/workouts/{id}/activity", handlers.LinkWorkoutActivity(s.workoutStore).ServeHTTP)
				r.Delete("/workouts/{id}/activity", handlers.UnlinkWorkoutActivity(s.workoutStore).ServeHTTP)
			}

			if s.queries != nil {
				r.Get("/activities", handlers.ListActivities(s.queries).ServeHTTP)
				r.Get("/activities/{id}", handlers.GetActivity(s.queries).ServeHTTP)
				// Phase 1.6 (issue #18): Post-Activity needs per-point
				// `time` + `latlng`. The read endpoint returns every stored
				// stream; the refresh endpoint re-imports them for
				// activities created before `time` was requested.
				r.Get("/activities/{id}/streams", handlers.GetActivityStreams(s.queries).ServeHTTP)
				r.Post("/activities/{id}/streams/refresh", handlers.PostActivityStreamsRefresh(s.queries, s.riverInserter).ServeHTTP)
				// Fase 3.1 (issue #365): top climbs by D+ of one activity,
				// computed from its stored streams with the GPX lab detector.
				r.Get("/activities/{id}/climbs", handlers.GetActivityClimbs(s.queries).ServeHTTP)
				r.Get("/sync/status", handlers.SyncStatus(s.queries).ServeHTTP)
				r.Get("/me/preferences", handlers.GetPreferences(s.queries).ServeHTTP)
				r.Patch("/me/preferences", handlers.PatchPreferences(s.queries).ServeHTTP)

				// Fase 1.4 dashboard endpoints (issue #16, PR3).
				// /summary + /load + /hr-zones + /recalc.
				// El recalc handler necesita un River inserter (DA-004);
				// si el server no tiene uno configurado, el handler
				// responde 503 (decisión PR3) en lugar de panic.
				//
				// /cardiac-drift (DA-007, PR-B) devuelve el drift por
				// actividad calculado desde los streams HR almacenados
				// en `activity_streams`.
				r.Route("/dashboard", func(r chi.Router) {
					r.Get("/summary", handlers.GetDashboardSummary(s.queries).ServeHTTP)
					r.Get("/load", handlers.GetTrainingLoad(s.queries).ServeHTTP)
					r.Get("/hr-zones", handlers.GetHRZones(s.queries).ServeHTTP)
					r.Get("/cardiac-drift", handlers.GetCardiacDrift(s.queries).ServeHTTP)
					r.Post("/recalc", handlers.PostDashboardRecalc(s.queries, s.riverInserter).ServeHTTP)
				})

				// Fase 1.5 (issue #17, T7): API de los análisis de IA
				// opcionales. Las tres rutas viven en el grupo
				// autenticado y funcionan con la IA apagada: el estado
				// se puede consultar siempre y el POST responde 503
				// cuando la IA no está disponible.
				//
				// El encolador de River es el mismo que usa
				// /dashboard/recalc: si no hay cola de jobs, el POST
				// responde 503 sin crear la fila.
				r.Route("/ai", func(r chi.Router) {
					r.Get("/status", handlers.GetAIStatus(s.queries, s.cfg.AI).ServeHTTP)
					r.Get("/analyses", handlers.ListAIAnalyses(s.queries).ServeHTTP)
					r.Post("/analyses", handlers.PostAIAnalysis(s.queries, s.riverInserter, s.cfg.AI).ServeHTTP)
				})
			}

			if s.gpxStore != nil {
				r.Route("/gpx", func(r chi.Router) {
					r.Post("/upload", handlers.UploadGPX(s.gpxStore, s.gpxParser, s.gpxValidator, s.gpxAnalyzer, s.gpxClimbDetector, s.gpxRiskDetector, s.gpxTypeDetector, s.gpxHasher).ServeHTTP)
					r.Get("/", handlers.ListGPX(s.gpxStore).ServeHTTP)
					r.Get("/{id}", handlers.GetGPX(s.gpxStore).ServeHTTP)
					// Phase 1.6 (issue #18): environmental context is
					// served by the backend so the SPA keeps its
					// `connect-src 'self'` CSP. Both handlers derive the
					// coordinates from the stored track, never from the
					// client, and degrade independently of the detail page.
					r.Get("/{id}/weather", handlers.GetGPXWeather(s.gpxStore, weather.NewClient()).ServeHTTP)
					r.Get("/{id}/terrain", handlers.GetGPXTerrain(s.gpxStore, terrain.NewClient()).ServeHTTP)
					r.Delete("/{id}", handlers.DeleteGPX(s.gpxStore).ServeHTTP)
					r.Post("/compare", handlers.CompareGPX(s.gpxStore).ServeHTTP)
				})
			}

			// Strava OAuth connect (AUD-02, issue #163): sigue bajo /api porque
			// el frontend lo llama con fetch() y lleva Authorization. Devuelve
			// JSON con authorize_url (el state firmado lleva el user_id por dentro)
			// y el frontend hace window.location.assign(url).
			// El callback está montado arriba, fuera de /api.
			if s.stravaClient != nil && s.stravaStore != nil && s.stravaCipherKey != nil {
				r.Get("/strava/connect", strava.ConnectHandler(s.stravaClient, s.stravaCipherKey))
			}

			// Strava connection management (closes-159-strava-disconnect, PR2):
			// DELETE /api/v1/strava/connection — drops the encrypted tokens row.
			// Only requires the Querier (no Strava client/cipher needed). PR3
			// will add GET on the same path so the SPA can show the real state.
			if s.queries != nil {
				r.Delete("/strava/connection", handlers.DeleteStravaConnection(s.queries).ServeHTTP)
			}

			// Custom NotFound and MethodNotAllowed for v1 API (RFC 9457 ProblemDetail)
			r.NotFound(func(w http.ResponseWriter, r *http.Request) {
				requestID := middleware.GetReqID(r.Context())
				problem := handlers.NewNotFound("endpoint not found", requestID)
				handlers.WriteProblem(w, problem)
			})
			r.MethodNotAllowed(func(w http.ResponseWriter, r *http.Request) {
				requestID := middleware.GetReqID(r.Context())
				problem := handlers.ProblemDetail{
					Type:     "about:blank",
					Title:    "Method Not Allowed",
					Status:   http.StatusMethodNotAllowed,
					Detail:   "method " + r.Method + " not allowed for this endpoint",
					Instance: requestID,
				}
				handlers.WriteProblem(w, problem)
			})
		})

		// Catch unknown API versions and return 404
		r.NotFound(func(w http.ResponseWriter, r *http.Request) {
			requestID := middleware.GetReqID(r.Context())
			problem := handlers.NewNotFound("API version not found", requestID)
			handlers.WriteProblem(w, problem)
		})
	})

	// SPA: cualquier otra ruta (incluida /) sirve la SPA embebida con fallback
	// a index.html para el client-side routing.
	r.Handle("/*", frontend.Handler())

	return r
}

// clerkCSPHost devuelve el host de Clerk que la CSP debe autorizar: ninguno
// con AUTH_DISABLED, porque entonces la SPA no carga Clerk aunque haya clave.
func clerkCSPHost(cfg *config.Config) string {
	if cfg.AuthDisabled {
		return ""
	}
	return cfg.ClerkFrontendAPI
}

// devUserMiddleware inyecta un usuario sintético en el contexto para
// saltarse Clerk + invite gate cuando cfg.AuthDisabled=true. Solo se monta
// en ese caso (router.go línea ~175). El UUID se genera una vez por
// proceso — los handlers que persistan datos obtendrán un user_id estable
// dentro de la misma ejecución del binario.
//
// ponytail: ID hardcodeado a dev@local; aceptable porque este modo es
// solo dev y ningún handler hace upsert por user_id sin que el operador
// lo sepa (logs explícitos al arrancar).
func devUserMiddleware() func(http.Handler) http.Handler {
	devID := uuid.New().String()
	devUser := &auth.User{
		ID:           devID,
		ClerkUserID:  "dev_clerk_user",
		Email:        "dev@local",
		DisplayName:  "Local Dev",
		InviteStatus: "active",
	}
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx := auth.WithAuthUser(r.Context(), devUser)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}
