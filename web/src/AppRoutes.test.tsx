// TDD contract for the route tree (Fase 1.4, DW-001).
// The dashboard lives at /dashboard and the legacy /rendimiento alias
// redirects to it. The dashboard route is lazy loaded (ECharts lives in
// its own chunk), so the assertions await the lazy chunk to resolve.

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './AppRoutes';
import { AuthModeContext, type AuthMode } from './auth';

vi.mock('@clerk/react', () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false, userId: null }),
  SignIn: () => <p>formulario de Clerk</p>,
  SignUp: () => <p>registro de Clerk</p>,
  UserButton: () => <button type="button">Cuenta</button>,
  SignOutButton: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// The routes read the sign-in mode that AuthRoot provides in the app.
function renderAt(path: string, mode: AuthMode = 'disabled') {
  return render(
    <AuthModeContext.Provider value={mode}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthModeContext.Provider>,
  );
}

vi.mock('./lib/api/workouts', () => ({
  listWorkouts: vi
    .fn()
    .mockResolvedValue({ data: [], total: 0, limit: 20, offset: 0, has_next: false }),
  createWorkout: vi.fn(),
  updateWorkout: vi.fn(),
  deleteWorkout: vi.fn(),
}));
vi.mock('./lib/api/calendar', () => ({
  listCalendarActivities: vi.fn().mockResolvedValue({ activities: [] }),
  loadCalendarComparison: vi.fn().mockResolvedValue({ periods: [] }),
}));
vi.mock('./lib/api/profile', () => ({
  getPreferences: vi.fn().mockResolvedValue({
    hr_max: null,
    lthr: null,
    ftp: null,
    level: null,
    timezone: 'UTC',
    ai_enabled: false,
  }),
}));

describe('AppRoutes', () => {
  // The dashboard route is lazy loaded, so the first render has to
  // transform the whole dashboard module graph (ECharts included).
  // Under a parallel test run that can take longer than the default
  // 1s wait: the assertions below allow 5s.
  const LAZY_TIMEOUT = { timeout: 5000 };

  it('mounts the activity detail at /actividades/:id', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderAt('/actividades/123');
    expect(await screen.findByText('Cargando actividad…')).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('sends a signed-out Clerk user from a private page to /entrar', async () => {
    renderAt('/carreras', 'clerk');
    expect(await screen.findByText('formulario de Clerk')).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });

  it('serves the sign-up page at /registro', async () => {
    renderAt('/registro', 'clerk');
    expect(await screen.findByText('registro de Clerk')).toBeInTheDocument();
  });

  it('skips the sign-in page when auth is disabled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    renderAt('/entrar');
    // "/" goes on to the lab inside the shell: no Clerk form.
    expect(await screen.findByRole('banner')).toBeInTheDocument();
    expect(screen.queryByText('formulario de Clerk')).not.toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('mounts planned workouts at the SPA route', async () => {
    renderAt('/entrenos');
    expect(await screen.findByText(/Próximas sesiones:/)).toBeInTheDocument();
    expect(document.querySelectorAll('main')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Entrenos' })).toBeInTheDocument();
    // On a phone Entrenos lives in the "Más" sheet of the bottom nav.
    expect(document.querySelector('dialog a[href="/entrenos"]')).toHaveTextContent('Entrenos');
  });

  it('mounts the interactive calendar at /calendario inside the shell navigation', async () => {
    renderAt('/calendario');
    expect(
      await screen.findByRole('heading', { name: 'Calendario' }, LAZY_TIMEOUT),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('bottom-nav').querySelector('a[href="/calendario"]'),
    ).toHaveTextContent('Calendario');
  });

  it('mounts race goals and exposes the mobile and desktop links', async () => {
    renderAt('/carreras');
    expect(await screen.findByRole('heading', { name: 'Carreras' })).toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav').querySelector('a[href="/carreras"]')).toHaveTextContent(
      'Carreras',
    );
    expect(
      screen.getByRole('navigation', { name: 'Principal' }).querySelector('a[href="/carreras"]'),
    ).toHaveTextContent('Carreras');
  });

  it('mounts the dashboard page on /dashboard', async () => {
    renderAt('/dashboard');
    expect(
      await screen.findByTestId('period-selector', undefined, LAZY_TIMEOUT),
    ).toBeInTheDocument();
  });

  it('redirects the legacy /rendimiento route to /dashboard', async () => {
    renderAt('/rendimiento');
    expect(
      await screen.findByTestId('period-selector', undefined, LAZY_TIMEOUT),
    ).toBeInTheDocument();
  });

  it('keeps the dashboard inside the AppShell navigation', async () => {
    renderAt('/dashboard');
    expect(await screen.findByTestId('period-selector', undefined, LAZY_TIMEOUT)).toBeVisible();
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
    expect(document.querySelector('dialog a[href="/dashboard"]')).toHaveTextContent('Rendimiento');
  });
});
