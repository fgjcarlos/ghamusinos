// Route tree of the SPA. Extracted from main.tsx so the routes can be
// exercised in the tests (the legacy /rendimiento alias, the nav
// entries and the AppShell layout).

import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import Activities from './routes/activities';
import ActivityDetailRoute from './routes/activity-detail';
import Lab from './routes/lab';
import LabCompare from './routes/lab-compare';
import Profile from './routes/profile';
import { RouteDetailContainer } from './features/gpx/RouteDetailContainer';
import { AccountButton, RequireAuth, SignInPage, SignUpPage, useAuthMode } from './auth';
import { AppShell } from './ui/AppShell';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { WorkoutsContainer } from './features/workouts/WorkoutsContainer';
import { RaceDetailRoute, RacesPage } from './features/races/RacesPage';
import { TodayContainer } from './features/today';

// Load the chart routes lazily so other routes do not pay for ECharts.
const Dashboard = lazy(() => import('./routes/dashboard'));
const Calendar = lazy(() =>
  import('./features/calendar/CalendarContainer').then(({ CalendarContainer }) => ({
    default: CalendarContainer,
  })),
);
const Reports = lazy(() =>
  import('./features/reports/ReportsPage').then(({ ReportsPage }) => ({ default: ReportsPage })),
);

// Reads the :id URL param and forwards it to the container. Both
// /rutas/:id and /lab/:id mount this same wrapper so the legacy alias
// keeps working without a separate handler.
function RouteDetailWithId() {
  const { id } = useParams<{ id: string }>();
  return <RouteDetailContainer trackId={id ?? ''} />;
}

export function AppRoutes() {
  const clerk = useAuthMode() === 'clerk';
  return (
    <Routes>
      {/* Sign-in pages live outside the shell and the guard (issue #306). */}
      <Route path="/entrar/*" element={<SignInPage />} />
      <Route path="/registro/*" element={<SignUpPage />} />
      <Route element={<RequireAuth />}>
        <Route
          element={<AppShell lastSync={null} {...(clerk ? { account: <AccountButton /> } : {})} />}
        >
          <Route path="/" element={<Navigate to="/hoy" replace />} />
          <Route path="/hoy" element={<TodayContainer />} />
          <Route path="/rutas" element={<Lab />} />
          <Route path="/rutas/:id" element={<RouteDetailWithId />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/lab/:id" element={<RouteDetailWithId />} />
          <Route path="/lab/compare" element={<LabCompare />} />
          <Route path="/actividades" element={<Activities />} />
          <Route path="/actividades/:id" element={<ActivityDetailRoute />} />
          <Route path="/entrenos" element={<WorkoutsContainer />} />
          <Route path="/carreras" element={<RacesPage />} />
          <Route path="/carreras/:id" element={<RaceDetailRoute />} />
          <Route
            path="/calendario"
            element={
              <ErrorBoundary message="No se pudo cargar el calendario.">
                <Suspense fallback={<div role="status">Cargando calendario…</div>}>
                  <Calendar />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route
            path="/reportes"
            element={
              <ErrorBoundary message="No se pudo cargar los reportes.">
                <Suspense fallback={<div role="status">Cargando reportes…</div>}>
                  <Reports />
                </Suspense>
              </ErrorBoundary>
            }
          />
          <Route path="/perfil" element={<Profile />} />
          <Route
            path="/dashboard"
            element={
              <ErrorBoundary message="No se pudo cargar el panel de rendimiento.">
                <Suspense fallback={<div role="status">Cargando dashboard…</div>}>
                  <Dashboard />
                </Suspense>
              </ErrorBoundary>
            }
          />
          {/* Alias histórico: la pantalla de rendimiento ahora vive en
            /dashboard, pero los enlaces antiguos siguen funcionando. */}
          <Route path="/rendimiento" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
