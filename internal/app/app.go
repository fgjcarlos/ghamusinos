// Package app conecta configuración, servidor HTTP y dependencias del binario.
package app

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/riverqueue/river"

	"github.com/fgjcarlos/ghamusinos/internal/ai"
	"github.com/fgjcarlos/ghamusinos/internal/auth"
	"github.com/fgjcarlos/ghamusinos/internal/blocks"
	"github.com/fgjcarlos/ghamusinos/internal/config"
	"github.com/fgjcarlos/ghamusinos/internal/db"
	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/gpx"
	apphttp "github.com/fgjcarlos/ghamusinos/internal/http"
	"github.com/fgjcarlos/ghamusinos/internal/jobs"
	"github.com/fgjcarlos/ghamusinos/internal/mcp"
	"github.com/fgjcarlos/ghamusinos/internal/pat"
	"github.com/fgjcarlos/ghamusinos/internal/profile"
	"github.com/fgjcarlos/ghamusinos/internal/races"
	"github.com/fgjcarlos/ghamusinos/internal/reports"
	"github.com/fgjcarlos/ghamusinos/internal/strava"
	"github.com/fgjcarlos/ghamusinos/internal/tools"
	"github.com/fgjcarlos/ghamusinos/internal/workouts"
)

const shutdownTimeout = 10 * time.Second

// Run arranca el servidor HTTP y el River job queue, bloqueando hasta que se
// recibe una señal de apagado (SIGINT/SIGTERM), momento en el que hace un
// shutdown ordenado para ambos.
func Run() error {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	return run(ctx)
}

// run contains the production composition behind a cancellable context so the
// binary wiring can be exercised without sending a process-wide signal.
func run(ctx context.Context) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}

	pool, err := db.Connect(ctx, cfg.DatabaseURL, cfg.Pool)
	if err != nil {
		return err
	}
	defer pool.Close()

	slog.Info("conexión a base de datos establecida")
	queries := sqlc.New(pool)

	// Initialize River client for job queue. AUD-04 (issue #164): the workers
	// are constructed from a Deps bundle instead of package globals; NewClient
	// returns an error if any required dependency is missing so the binary fails
	// fast at startup rather than at the first job. The Strava-bound workers
	// are only registered when cfg.Strava is populated.
	//
	// River itself is optional: when cfg.Strava is nil (dev without Strava
	// credentials), every registered worker is Strava-bound and there is no
	// job queue to run. Skipping NewClient entirely keeps the API server
	// bootable in API-only mode; the OAuth callback's RiverEnqueuer stays
	// nil-safe because RiverEnqueuerAdapter.EnqueueImportStrava already
	// errors when Client is nil. Fix for the boot-time error
	// "client Queues and Workers must be configured for a client to start
	// working" that blocked the dev smoke test on a Strava-less instance.
	var riverClient *river.Client[pgx.Tx]
	var stravaEnqueuer *jobs.RiverEnqueuerAdapter
	var webhookStore strava.ActivityEventStore

	// La IA opcional (fase 1.5) necesita su propio analizador. Se
	// construye solo cuando la configuración global de IA está activa y
	// disponible; si falta la credencial o el modelo, la IA queda no
	// disponible y el producto determinista sigue igual (S7).
	aiAnalyzer := buildAIAnalyzer(cfg)

	// River es opcional: hace falta con Strava configurado o con la IA
	// activa. Sin ninguno de los dos, la API sigue arrancable en modo
	// API-only y no hay cola de jobs que ejecutar (S7).
	if cfg.Strava != nil || aiAnalyzer != nil {
		var stravaForWorkers *strava.Client
		var cipherForWorkers []byte
		// Build the same Strava client buildRouter uses, so both the HTTP
		// handlers and the workers share one instance.
		if cfg.Strava != nil {
			sc, scErr := strava.NewClient(strava.Config{
				ClientID:     cfg.Strava.ClientID,
				ClientSecret: cfg.Strava.ClientSecret,
				RedirectURL:  cfg.Strava.RedirectURL,
				Scopes:       cfg.Strava.Scopes,
			})
			if scErr != nil {
				slog.Warn("strava: cliente no inicializado, workers Strava deshabilitados", "err", scErr)
			} else {
				stravaForWorkers = sc
				cipherForWorkers = cfg.Strava.CipherKey
			}
		}
		client, err := jobs.NewClient(ctx, pool, jobs.Deps{
			Pool:      pool,
			Config:    cfg,
			Strava:    stravaForWorkers,
			CipherKey: cipherForWorkers,
			AI:        aiAnalyzer,
		}, stravaForWorkers != nil)
		if err != nil {
			return err
		}
		riverClient = client
		// AUD-04 AC: el callback OAuth encola el backfill con este adapter.
		// Se construye aquí (no en buildRouter) porque necesita el *river.Client
		// que acabamos de crear; buildRouter solo recibe la Server.
		if stravaForWorkers != nil {
			stravaEnqueuer = &jobs.RiverEnqueuerAdapter{Client: riverClient}
			webhookStore = jobs.NewActivityEventStoreAdapter(queries, riverClient)
		}
		defer func() {
			shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
			defer cancel()
			_ = riverClient.Stop(shutdownCtx) //nolint:errcheck
		}()
		if err := riverClient.Start(ctx); err != nil {
			return err
		}
		slog.Info("River job queue workers iniciados")
	} else {
		slog.Info("River job queue deshabilitado (sin Strava ni IA activa); API-only mode")
	}

	addr := ":" + cfg.Port
	srv := &http.Server{
		Addr:              addr,
		Handler:           buildRouter(cfg, pool, queries, stravaEnqueuer, webhookStore, riverClient),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	errCh := make(chan error, 1)
	go func() {
		slog.Info("servidor escuchando", "addr", addr)
		err := srv.ListenAndServe()
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- err
			return
		}
		close(errCh)
	}()

	select {
	case err := <-errCh:
		return err
	case <-ctx.Done():
		slog.Info("apagando servidor y job queue")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
		defer cancel()
		if err := srv.Shutdown(shutdownCtx); err != nil {
			return err
		}
		// Espera a que la goroutine de ListenAndServe termine limpiamente
		// antes de salir (evita data races en arranques/paradas repetidos).
		<-errCh
		return nil
	}
}

// buildAIAnalyzer construye el analizador de IA a partir de la
// configuración global. Devuelve nil cuando la IA está desactivada, no
// disponible o mal configurada: en ese caso el producto determinista
// sigue funcionando igual y la función de IA se reporta como no
// disponible (S7). Nunca devuelve un error: una IA mal configurada no
// puede impedir que la aplicación arranque.
func buildAIAnalyzer(cfg *config.Config) ai.Analyzer {
	if cfg == nil || !cfg.AI.Available {
		return nil
	}
	provider, err := ai.ParseProvider(cfg.AI.Provider)
	if err != nil {
		slog.Warn("ai: proveedor no válido, análisis IA deshabilitado", "err", err)
		return nil
	}
	analyzer, err := ai.NewAnalyzer(ai.ProviderConfig{
		Provider: provider,
		Model:    cfg.AI.Model,
		APIKey:   cfg.AI.APIKey,
	})
	if err != nil {
		slog.Warn("ai: analizador no inicializado, análisis IA deshabilitado", "err", err)
		return nil
	}
	slog.Info("ai: analizador listo", "provider", string(provider), "model", cfg.AI.Model)
	return analyzer
}

// buildRouter monta el router con todas las dependencias cableadas.
// Se extrae de Run() para que app_test.go pueda construir un server
// equivalente sin arrancarlo.
//
// Strava (issue #14, fase 1.2) se monta solo si cfg.Strava != nil
// (vars de entorno presentes). En su ausencia, /api/v1/strava/* no
// existe como ruta — comportamiento correcto bajo el NotFound del grupo v1.
//
// stravaEnqueuer is the RiverEnqueuer that the OAuth callback uses to
// schedule the backfill after a successful token exchange (AUD-04 AC:
// "Conectar Strava encola un ImportStravaArgs"). It is non-nil in
// production when cfg.Strava != nil because app.Run wires it before
// calling buildRouter; in dev (Strava disabled) it is nil and the
// OAuth callback is not mounted, so the seam stays nil-safe.
func buildRouter(cfg *config.Config, pool *pgxpool.Pool, queries sqlc.Querier, stravaEnqueuer strava.RiverEnqueuer, webhookStore strava.ActivityEventStore, riverClient *river.Client[pgx.Tx]) http.Handler {
	server := apphttp.NewServer(pool, queries, cfg)
	// Wire the transactional invite promoter (issue #168, A1). The promoter
	// is what commits MarkInviteAccepted + UpdateUserInviteStatus atomically;
	// nil is only acceptable when AUTH_DISABLED=true skips the invite gate.
	server.WithInvitePromoter(auth.NewPGXInvitePromoter(pool))
	server.WithGPX(
		gpx.NewTransactionalSQLCStore(pool),
		gpx.Parser{},
		gpx.Validator{},
		gpx.Analyzer{},
		gpx.ClimbService{},
		gpx.RiskService{},
		gpx.TrackTypeService{},
		gpx.Hasher{},
	)
	server.WithWorkouts(workouts.NewStore(queries))
	server.WithRaces(races.NewStore(queries))
	server.WithBlocks(blocks.NewStore(pool))
	server.WithReports(reports.NewStore(queries))

	// MCP server and its personal access tokens (ADR 0005, issue #372).
	tokens := pat.NewStore(queries)
	server.WithTokens(tokens)
	server.WithMCP(mcp.Handler(
		tools.Default(tools.Deps{Profile: profile.NewStore(queries)}),
		tokens,
		mcp.Options{},
	))

	if cfg.Strava != nil {
		stravaClient, err := strava.NewClient(strava.Config{
			ClientID:     cfg.Strava.ClientID,
			ClientSecret: cfg.Strava.ClientSecret,
			RedirectURL:  cfg.Strava.RedirectURL,
			Scopes:       cfg.Strava.Scopes,
		})
		if err != nil {
			// NewClient solo falla si ClientID/Secret están vacíos;
			// loadStravaConfig ya validó eso, así que esto es paranoia
			// defense-in-depth: log y continuamos sin Strava.
			slog.Warn("strava: cliente no inicializado, rutas OAuth deshabilitadas", "err", err)
		} else {
			store := strava.NewSQLCTokenStore(queries)
			server.WithStrava(stravaClient, store, stravaEnqueuer, cfg.Strava.CipherKey)
			if webhookStore != nil {
				server.WithWebhooks(webhookStore)
			}
			slog.Info("strava: rutas OAuth habilitadas", "redirect", cfg.Strava.RedirectURL)
		}
	}

	// Wire the River inserter for POST /dashboard/recalc (DA-004, issue #16 PR3).
	// nil is acceptable: the handler will respond 503 with a clear message
	// when the dev stack has no River queue.
	if riverClient != nil {
		server.WithRiverInserter(riverClient)
	}

	return server.Router()
}
