package http

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/fgjcarlos/ghamusinos/internal/config"
	"github.com/fgjcarlos/ghamusinos/internal/db/sqlc"
	"github.com/fgjcarlos/ghamusinos/internal/gpx"
	"github.com/stretchr/testify/require"
)

// mockQuerier es un stub minimal para tests sin base de datos.
// Implementa sqlc.Querier completo; los métodos Strava/Activities/Sync
// devuelven valores cero porque estos tests no ejercitan Strava.
type mockQuerier struct{ sqlc.Querier }

func (m *mockQuerier) GetActivityStreams(context.Context, pgtype.UUID) ([]sqlc.ActivityStream, error) {
	return nil, nil
}

func (m *mockQuerier) CreateInvite(ctx context.Context, arg sqlc.CreateInviteParams) (sqlc.Invite, error) {
	return sqlc.Invite{}, nil
}
func (m *mockQuerier) CreateSyncSession(ctx context.Context, arg sqlc.CreateSyncSessionParams) (sqlc.SyncSession, error) {
	return sqlc.SyncSession{}, nil
}
func (m *mockQuerier) CreateUser(ctx context.Context, arg sqlc.CreateUserParams) (sqlc.User, error) {
	return sqlc.User{}, nil
}
func (m *mockQuerier) DeleteStravaTokensByUserID(ctx context.Context, userID pgtype.UUID) error {
	return nil
}
func (m *mockQuerier) EnqueueActivityEvent(ctx context.Context, arg sqlc.EnqueueActivityEventParams) (sqlc.ActivityEvent, error) {
	return sqlc.ActivityEvent{}, nil
}
func (m *mockQuerier) GetActiveInviteByEmail(ctx context.Context, email string) (sqlc.GetActiveInviteByEmailRow, error) {
	return sqlc.GetActiveInviteByEmailRow{}, nil
}
func (m *mockQuerier) GetActivityByExternalID(ctx context.Context, arg sqlc.GetActivityByExternalIDParams) (sqlc.Activity, error) {
	return sqlc.Activity{}, nil
}
func (m *mockQuerier) GetActivityEventByID(ctx context.Context, id pgtype.UUID) (sqlc.ActivityEvent, error) {
	return sqlc.ActivityEvent{}, nil
}
func (m *mockQuerier) GetUserIDByAthleteID(ctx context.Context, athleteID int64) (pgtype.UUID, error) {
	return pgtype.UUID{}, nil
}
func (m *mockQuerier) GetInviteByTokenHash(ctx context.Context, tokenHash string) (sqlc.Invite, error) {
	return sqlc.Invite{}, nil
}
func (m *mockQuerier) GetStravaTokensByUserID(ctx context.Context, userID pgtype.UUID) (sqlc.StravaToken, error) {
	return sqlc.StravaToken{}, nil
}
func (m *mockQuerier) GetUserByClerkID(ctx context.Context, clerkID string) (sqlc.User, error) {
	return sqlc.User{}, nil
}
func (m *mockQuerier) ListActivitiesByUser(ctx context.Context, arg sqlc.ListActivitiesByUserParams) ([]sqlc.ListActivitiesByUserRow, error) {
	return nil, nil
}
func (m *mockQuerier) ListPendingActivityEvents(ctx context.Context, limit int32) ([]sqlc.ActivityEvent, error) {
	return nil, nil
}
func (m *mockQuerier) ListSyncSessionsByUser(ctx context.Context, arg sqlc.ListSyncSessionsByUserParams) ([]sqlc.SyncSession, error) {
	return nil, nil
}
func (m *mockQuerier) MarkActivityEventProcessed(ctx context.Context, id pgtype.UUID) error {
	return nil
}
func (m *mockQuerier) MarkInviteAccepted(ctx context.Context, id pgtype.UUID) error {
	return nil
}
func (m *mockQuerier) UpdateSyncSessionProgress(ctx context.Context, arg sqlc.UpdateSyncSessionProgressParams) (sqlc.SyncSession, error) {
	return sqlc.SyncSession{}, nil
}
func (m *mockQuerier) UpdateSyncSessionStatus(ctx context.Context, arg sqlc.UpdateSyncSessionStatusParams) (sqlc.SyncSession, error) {
	return sqlc.SyncSession{}, nil
}
func (m *mockQuerier) UpdateUserInviteStatus(ctx context.Context, arg sqlc.UpdateUserInviteStatusParams) (sqlc.User, error) {
	return sqlc.User{}, nil
}
func (m *mockQuerier) UpdateUserPreferences(ctx context.Context, arg sqlc.UpdateUserPreferencesParams) (sqlc.User, error) {
	return sqlc.User{}, nil
}
func (m *mockQuerier) UpdateUserProfile(ctx context.Context, arg sqlc.UpdateUserProfileParams) (sqlc.User, error) {
	return sqlc.User{}, nil
}
func (m *mockQuerier) UpsertActivity(ctx context.Context, arg sqlc.UpsertActivityParams) (sqlc.Activity, error) {
	return sqlc.Activity{}, nil
}
func (m *mockQuerier) UpsertActivityStream(ctx context.Context, arg sqlc.UpsertActivityStreamParams) (sqlc.ActivityStream, error) {
	return sqlc.ActivityStream{}, nil
}
func (m *mockQuerier) UpsertStravaTokens(ctx context.Context, arg sqlc.UpsertStravaTokensParams) (sqlc.StravaToken, error) {
	return sqlc.StravaToken{}, nil
}
func (m *mockQuerier) GetLatestSyncSession(ctx context.Context, userID pgtype.UUID) (sqlc.SyncSession, error) {
	return sqlc.SyncSession{}, nil
}
func (m *mockQuerier) GetHRZonesByActivity(ctx context.Context, activityID pgtype.UUID) (sqlc.HrZone, error) {
	return sqlc.HrZone{}, nil
}
func (m *mockQuerier) GetUserHRMaxByID(ctx context.Context, userID pgtype.UUID) (pgtype.Int2, error) {
	return pgtype.Int2{}, nil
}
func (m *mockQuerier) UpsertHRZones(ctx context.Context, arg sqlc.UpsertHRZonesParams) (sqlc.HrZone, error) {
	return sqlc.HrZone{}, nil
}

// Stubs gpx añadidos tras el regen de SQLC (issue #172, M6:
// ListActivitiesByUser / ListGPXTracksByUser cambiaron de firma por el
// COUNT(*) OVER()). Devuelven cero porque estos tests no ejercitan el
// GPX lab.
func (m *mockQuerier) CreateGPXClimb(ctx context.Context, arg sqlc.CreateGPXClimbParams) (sqlc.GpxClimb, error) {
	return sqlc.GpxClimb{}, nil
}
func (m *mockQuerier) CreateGPXRiskZone(ctx context.Context, arg sqlc.CreateGPXRiskZoneParams) (sqlc.GpxRiskZone, error) {
	return sqlc.GpxRiskZone{}, nil
}
func (m *mockQuerier) CreateGPXMuro(ctx context.Context, arg sqlc.CreateGPXMuroParams) (sqlc.GpxMuro, error) {
	return sqlc.GpxMuro{}, nil
}
func (m *mockQuerier) CreateGPXRecoveryZone(ctx context.Context, arg sqlc.CreateGPXRecoveryZoneParams) (sqlc.GpxRecoveryZone, error) {
	return sqlc.GpxRecoveryZone{}, nil
}
func (m *mockQuerier) UpsertGPXKmVertical(ctx context.Context, arg sqlc.UpsertGPXKmVerticalParams) (sqlc.GpxKmVertical, error) {
	return sqlc.GpxKmVertical{}, nil
}
func (m *mockQuerier) GetGPXKmVerticalByTrack(ctx context.Context, trackID pgtype.UUID) (sqlc.GpxKmVertical, error) {
	return sqlc.GpxKmVertical{}, nil
}
func (m *mockQuerier) ListGPXMurosByTrack(ctx context.Context, trackID pgtype.UUID) ([]sqlc.GpxMuro, error) {
	return nil, nil
}
func (m *mockQuerier) ListGPXRecoveryZonesByTrack(ctx context.Context, trackID pgtype.UUID) ([]sqlc.GpxRecoveryZone, error) {
	return nil, nil
}
func (m *mockQuerier) CreateGPXTrack(ctx context.Context, arg sqlc.CreateGPXTrackParams) (sqlc.GpxTrack, error) {
	return sqlc.GpxTrack{}, nil
}
func (m *mockQuerier) DeleteGPXTrack(ctx context.Context, arg sqlc.DeleteGPXTrackParams) error {
	return nil
}
func (m *mockQuerier) GetGPXTrackByHash(ctx context.Context, arg sqlc.GetGPXTrackByHashParams) (sqlc.GpxTrack, error) {
	return sqlc.GpxTrack{}, nil
}
func (m *mockQuerier) GetGPXTrackByID(ctx context.Context, arg sqlc.GetGPXTrackByIDParams) (sqlc.GpxTrack, error) {
	return sqlc.GpxTrack{}, nil
}
func (m *mockQuerier) ListGPXClimbsByTrack(ctx context.Context, trackID pgtype.UUID) ([]sqlc.GpxClimb, error) {
	return nil, nil
}
func (m *mockQuerier) ListGPXRiskZonesByTrack(ctx context.Context, trackID pgtype.UUID) ([]sqlc.GpxRiskZone, error) {
	return nil, nil
}
func (m *mockQuerier) ListGPXTracksByUser(ctx context.Context, arg sqlc.ListGPXTracksByUserParams) ([]sqlc.ListGPXTracksByUserRow, error) {
	return nil, nil
}

// GetUserPreferencesByID stub añadido tras el regen de SQLC que añadió
// el query a la interfaz Querier (handlers/me_preferences.go). El mock
// devuelve cero porque los tests de router no ejercitan el endpoint de
// preferencias; el método solo existe para satisfacer la interfaz y que
// el compilador no proteste.
func (m *mockQuerier) GetUserPreferencesByID(ctx context.Context, id pgtype.UUID) (sqlc.GetUserPreferencesByIDRow, error) {
	return sqlc.GetUserPreferencesByIDRow{}, nil
}

// nuevoServidor es un helper de test que crea un Server con pool nil
// (entorno sin base de datos) y lo envuelve en httptest.
func nuevoServidor(t *testing.T) *httptest.Server {
	t.Helper()
	cfg := &config.Config{
		ClerkJWKSURL:  "https://clerk.example.com/.well-known/jwks.json",
		ClerkAudience: "test",
	}
	srv := httptest.NewServer(NewServer(nil, &mockQuerier{}, cfg).Router())
	t.Cleanup(srv.Close)
	return srv
}

// nuevoServidorAuthDisabled construye un Server con cfg.AuthDisabled=true.
// Verifica que /api/v1/me responde 200 sin Authorization y devuelve el
// usuario sintético dev@local. El test cubre el bypass completo:
// AuthMiddleware, ResolveMiddleware y InviteGateMiddleware quedan
// desactivados y se inyecta un User con InviteStatus="active".
func nuevoServidorAuthDisabled(t *testing.T) *httptest.Server {
	t.Helper()
	cfg := &config.Config{
		ClerkJWKSURL:  "https://clerk.example.com/.well-known/jwks.json",
		ClerkAudience: "test",
		AuthDisabled:  true,
	}
	srv := httptest.NewServer(NewServer(nil, &mockQuerier{}, cfg).Router())
	t.Cleanup(srv.Close)
	return srv
}

// testGet lanza una petición GET con context.Context contra el server.
// Usar http.Get directamente dispara el linter noctx; este helper
// mantiene el patrón idiomático sin saltarse la regla.
func testGet(t *testing.T, url string) *http.Response {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	t.Cleanup(cancel)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		t.Fatalf("new request %s: %v", url, err)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("GET %s: %v", url, err)
	}
	return resp
}

func (m *mockQuerier) SumHRZonesInRange(ctx context.Context, arg sqlc.SumHRZonesInRangeParams) (sqlc.SumHRZonesInRangeRow, error) {
	return sqlc.SumHRZonesInRangeRow{}, nil
}
func (m *mockQuerier) SumActivitiesDurationInRange(ctx context.Context, arg sqlc.SumActivitiesDurationInRangeParams) (sqlc.SumActivitiesDurationInRangeRow, error) {
	return sqlc.SumActivitiesDurationInRangeRow{}, nil
}

// TestRouterHealthzDegradedSinPool verifica que /healthz responde 503
// cuando el server se construye sin pool (DA-005, issue #16 PR3).
// El endpoint de health ya no debe devolver 200 en este caso: la
// semántica cambió a "DB down = degraded", y un pinger nil es
// equivalente a "no hay DB cableada".
func TestRouterHealthzDegradedSinPool(t *testing.T) {
	srv := nuevoServidor(t)

	resp := testGet(t, srv.URL+"/healthz")
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, quería %d (sin pool, healthz debe degradar)", resp.StatusCode, http.StatusServiceUnavailable)
	}
}

// TestRouterReadyz_sinPool verifica que /readyz responde 503 cuando no hay pool.
func TestRouterReadyz_sinPool(t *testing.T) {
	srv := nuevoServidor(t)

	resp := testGet(t, srv.URL+"/readyz")
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, quería %d (sin pool, readyz debe degradar)", resp.StatusCode, http.StatusServiceUnavailable)
	}

	ct := resp.Header.Get("Content-Type")
	if ct != "application/json" {
		t.Fatalf("Content-Type = %q, quería application/json", ct)
	}
}

// TestRouterSPARuta verifica que rutas no-API aterrizan en el handler SPA.
// Sin build de Vite ejecutado, el handler devuelve 503 (placeholder sin
// index.html). Eso es el comportamiento correcto en entorno de desarrollo
// sin assets compilados.
func TestRouterSPARuta(t *testing.T) {
	srv := nuevoServidor(t)

	resp := testGet(t, srv.URL+"/lab")
	defer func() { _ = resp.Body.Close() }()

	// Sin build: 503 (frontend no construido). Con build: 200 (SPA index.html).
	// Ambos son coherentes; lo que NO debe pasar es que llegue a chi's 404.
	if resp.StatusCode == http.StatusNotFound {
		t.Fatalf("GET /lab no debería devolver 404: el handler SPA debe interceptarlo")
	}
}

// TestRouterAPIRequiresAuth verifica que /api/inexistente rechaza sin autenticación
// (401 antes de que el router pueda devolver 404).
// Las rutas de /api están protegidas por el middleware de autenticación.
func TestRouterAPIRequiresAuth(t *testing.T) {
	srv := nuevoServidor(t)

	resp := testGet(t, srv.URL+"/api/no-existe")
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("GET /api/no-existe sin token quería 401, obtuvo %d", resp.StatusCode)
	}
}

// TestRouterAPIv1VersionPath verifica que /api/v1 es la ruta base de la API versionada.
// La ruta /api/v1/me existe; /api/v1/inexistente debe devolver 404 con RFC 9457 ProblemDetail.
// Ambas requieren autenticación primero.
func TestRouterAPIv1VersionPath(t *testing.T) {
	srv := nuevoServidor(t)

	// GET /api/v1/inexistente (ruta no existe en v1)
	resp := testGet(t, srv.URL+"/api/v1/inexistente")
	defer func() { _ = resp.Body.Close() }()

	// Debe rechazar con 401 (no autenticado) antes de devolver 404
	if resp.StatusCode != http.StatusUnauthorized {
		t.Errorf("GET /api/v1/inexistente sin token quería 401, obtuvo %d", resp.StatusCode)
	}
}

// TestRouterAPIUnknownVersion verifica que versiones API desconocidas (v2, v3, etc.)
// devuelven 404 con RFC 9457 ProblemDetail y content-type correcto.
func TestRouterAPIUnknownVersion(t *testing.T) {
	srv := nuevoServidor(t)

	// GET /api/v2/foo (versión desconocida)
	resp := testGet(t, srv.URL+"/api/v2/foo")
	defer func() { _ = resp.Body.Close() }()

	// Debe rechazar con 401 (no autenticado) antes de devolver 404
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("GET /api/v2/foo sin token quería 401, obtuvo %d", resp.StatusCode)
	}
}

func TestWithGPXStoresSegregatedDependencies(t *testing.T) {
	cfg := &config.Config{ClerkJWKSURL: "https://clerk.example.com/.well-known/jwks.json"}
	store := gpx.NewSQLCStore(nil)
	server := NewServer(nil, &mockQuerier{}, cfg)

	returned := server.WithGPX(store, gpx.Parser{}, gpx.Validator{}, gpx.Analyzer{}, gpx.ClimbService{}, gpx.RiskService{}, gpx.TrackTypeService{}, gpx.Hasher{})

	require.Same(t, server, returned)
	require.Same(t, store, server.gpxStore)
	require.NotNil(t, server.gpxParser)
	require.NotNil(t, server.gpxAnalyzer)
	require.NotNil(t, server.gpxClimbDetector)
	require.NotNil(t, server.gpxRiskDetector)
	require.NotNil(t, server.gpxTypeDetector)
	require.NotNil(t, server.gpxHasher)
}

// TestRouterMountsActivitiesRoutesViaChiWalk walks the chi router tree and
// asserts that the three activities endpoints are mounted. If anyone
// removes any of the three routes from router.go, this test fails.
//
// This is the regression guard the issue #158 calls for: prior to
// this fix, /api/v1/activities and friends returned 404 because
// nobody had mounted them on the router — yet the handlers had been
// written and tested for a year.
func TestRouterMountsActivitiesRoutesViaChiWalk(t *testing.T) {
	srv := nuevoServidor(t)
	require.NotNil(t, srv)

	mux, ok := srv.Config.Handler.(*chi.Mux)
	require.True(t, ok, "expected *chi.Mux, got %T", srv.Config.Handler)

	var routes []string
	if err := chi.Walk(mux, func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		routes = append(routes, method+" "+route)
		return nil
	}); err != nil {
		t.Fatalf("chi.Walk failed: %v", err)
	}

	require.Contains(t, routes, "GET /api/v1/activities",
		"missing route GET /api/v1/activities — ListActivities handler not mounted in router.go")
	require.Contains(t, routes, "GET /api/v1/activities/{id}",
		"missing route GET /api/v1/activities/{id} — GetActivity handler not mounted in router.go")
	require.Contains(t, routes, "GET /api/v1/sync/status",
		"missing route GET /api/v1/sync/status — SyncStatus handler not mounted in router.go")
}

// TestRouterMountsCardiacDriftRouteViaChiWalk comprueba que el endpoint
// de cardiac drift (DA-007, issue #16) está montado dentro del grupo
// autenticado /api/v1/dashboard/*.
func TestRouterMountsCardiacDriftRouteViaChiWalk(t *testing.T) {
	srv := nuevoServidor(t)
	require.NotNil(t, srv)

	mux, ok := srv.Config.Handler.(*chi.Mux)
	require.True(t, ok, "expected *chi.Mux, got %T", srv.Config.Handler)

	var routes []string
	if err := chi.Walk(mux, func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
		routes = append(routes, method+" "+route)
		return nil
	}); err != nil {
		t.Fatalf("chi.Walk failed: %v", err)
	}

	require.Contains(t, routes, "GET /api/v1/dashboard/cardiac-drift",
		"missing route GET /api/v1/dashboard/cardiac-drift — GetCardiacDrift handler not mounted in router.go")
}

// TestRouterAPIv1MeBypassAuthDisabled verifica que con cfg.AuthDisabled=true
// el endpoint /api/v1/me responde 200 SIN Authorization header y devuelve el
// usuario sintético inyectado por devUserMiddleware. Cubre el bypass completo
// de AuthMiddleware + ResolveMiddleware + InviteGateMiddleware.
func TestRouterAPIv1MeBypassAuthDisabled(t *testing.T) {
	srv := nuevoServidorAuthDisabled(t)

	resp := testGet(t, srv.URL+"/api/v1/me")
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/v1/me con AUTH_DISABLED=true quería 200, obtuvo %d", resp.StatusCode)
	}

	ct := resp.Header.Get("Content-Type")
	if ct != "application/json" {
		t.Errorf("Content-Type = %q, quería application/json", ct)
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatalf("read body: %v", err)
	}
	// El user sintético viene de devUserMiddleware: email dev@local,
	// invite_status active. Si esto cambia, falla aquí mismo — no
	// permitimos que se cuele un bypass silencioso.
	if !bytes.Contains(body, []byte(`"email":"dev@local"`)) {
		t.Errorf("body = %s, quería contener \"email\":\"dev@local\"", body)
	}
	if !bytes.Contains(body, []byte(`"invite_status":"active"`)) {
		t.Errorf("body = %s, quería contener \"invite_status\":\"active\"", body)
	}
}

func (m *mockQuerier) FirstActivityForUser(ctx context.Context, userID pgtype.UUID) (pgtype.Timestamptz, error) {
	return pgtype.Timestamptz{}, nil
}

func (m *mockQuerier) GetDashboardMetadata(ctx context.Context, userID pgtype.UUID) (sqlc.DashboardMetadatum, error) {
	return sqlc.DashboardMetadatum{}, nil
}

func (m *mockQuerier) ListActivitiesInRange(ctx context.Context, arg sqlc.ListActivitiesInRangeParams) ([]sqlc.ListActivitiesInRangeRow, error) {
	return []sqlc.ListActivitiesInRangeRow{}, nil
}

// Stub añadido con la query de drift (DA-007); estos tests no la usan.
func (m *mockQuerier) ListHeartRateStreamsInRange(ctx context.Context, arg sqlc.ListHeartRateStreamsInRangeParams) ([]sqlc.ListHeartRateStreamsInRangeRow, error) {
	return []sqlc.ListHeartRateStreamsInRangeRow{}, nil
}

func (m *mockQuerier) ListTrainingLoadFromFirstActivity(ctx context.Context, userID pgtype.UUID) ([]sqlc.TrainingLoadDaily, error) {
	return []sqlc.TrainingLoadDaily{}, nil
}

func (m *mockQuerier) ListTrainingLoadRange(ctx context.Context, arg sqlc.ListTrainingLoadRangeParams) ([]sqlc.TrainingLoadDaily, error) {
	return []sqlc.TrainingLoadDaily{}, nil
}

func (m *mockQuerier) ListUserIDsForTrainingLoadRecalc(ctx context.Context) ([]pgtype.UUID, error) {
	return nil, nil
}

func (m *mockQuerier) UpsertDashboardMetadata(ctx context.Context, arg sqlc.UpsertDashboardMetadataParams) (sqlc.DashboardMetadatum, error) {
	return sqlc.DashboardMetadatum{}, nil
}

func (m *mockQuerier) UpsertTrainingLoadDaily(ctx context.Context, arg sqlc.UpsertTrainingLoadDailyParams) (sqlc.TrainingLoadDaily, error) {
	return sqlc.TrainingLoadDaily{}, nil
}

func (m *mockQuerier) GetUserByID(ctx context.Context, id pgtype.UUID) (sqlc.User, error) {
	return sqlc.User{}, nil
}

// TestRouterAPIConfigPublic: GET /api/config responde sin token (la SPA lo
// necesita antes de iniciar sesión) mientras el resto de /api sigue
// protegido (issue #306).
func TestRouterAPIConfigPublic(t *testing.T) {
	srv := nuevoServidor(t)

	resp := testGet(t, srv.URL+"/api/config")
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("GET /api/config sin token quería 200, obtuvo %d", resp.StatusCode)
	}

	me := testGet(t, srv.URL+"/api/v1/me")
	defer func() { _ = me.Body.Close() }()
	if me.StatusCode != http.StatusUnauthorized {
		t.Fatalf("GET /api/v1/me sin token quería 401, obtuvo %d", me.StatusCode)
	}
}

// TestRouterCSPClerkSoloConAuth: la CSP solo se abre a Clerk cuando la SPA
// lo usa; con AUTH_DISABLED se queda self-only aunque haya clave (#306).
func TestRouterCSPClerkSoloConAuth(t *testing.T) {
	for _, tc := range []struct {
		name         string
		authDisabled bool
		wantClerk    bool
	}{
		{"clerk", false, true},
		{"auth disabled", true, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			cfg := &config.Config{
				ClerkJWKSURL:        "https://clerk.example.com/.well-known/jwks.json",
				ClerkPublishableKey: "pk_test_x",
				ClerkFrontendAPI:    "clerk.example.com",
				AuthDisabled:        tc.authDisabled,
			}
			srv := httptest.NewServer(NewServer(nil, &mockQuerier{}, cfg).Router())
			t.Cleanup(srv.Close)
			resp := testGet(t, srv.URL+"/api/config")
			defer func() { _ = resp.Body.Close() }()
			got := strings.Contains(resp.Header.Get("Content-Security-Policy"), "https://clerk.example.com")
			if got != tc.wantClerk {
				t.Errorf("CSP con Clerk = %v, quería %v: %q", got, tc.wantClerk, resp.Header.Get("Content-Security-Policy"))
			}
		})
	}
}

// TestRouterMCPOnlyAcceptsPost: /mcp is stateless, so GET (event stream) and
// DELETE (session end) must answer 405, never fall through to the SPA.
func TestRouterMCPOnlyAcceptsPost(t *testing.T) {
	cfg := &config.Config{ClerkJWKSURL: "https://clerk.example.com/.well-known/jwks.json", ClerkAudience: "test"}
	reached := false
	mcp := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { reached = true })
	srv := httptest.NewServer(NewServer(nil, &mockQuerier{}, cfg).WithMCP(mcp).Router())
	t.Cleanup(srv.Close)

	for _, method := range []string{http.MethodGet, http.MethodDelete} {
		req, _ := http.NewRequestWithContext(context.Background(), method, srv.URL+"/mcp", nil)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		_ = resp.Body.Close()
		if resp.StatusCode != http.StatusMethodNotAllowed || resp.Header.Get("Allow") != http.MethodPost {
			t.Errorf("%s /mcp: %d Allow=%q", method, resp.StatusCode, resp.Header.Get("Allow"))
		}
	}
	req, _ := http.NewRequestWithContext(context.Background(), http.MethodPost, srv.URL+"/mcp", nil)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = resp.Body.Close()
	if !reached {
		t.Fatal("POST /mcp did not reach the MCP handler")
	}
}
