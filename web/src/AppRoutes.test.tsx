// TDD contract for the route tree (Fase 1.4, DW-001).
// The dashboard lives at /dashboard and the legacy /rendimiento alias
// redirects to it. The dashboard route is lazy loaded (ECharts lives in
// its own chunk), so the assertions await the lazy chunk to resolve.

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './AppRoutes';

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
    vi.stubEnv('VITE_AUTH_TOKEN', '');
    render(
      <MemoryRouter initialEntries={['/actividades/123']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    // Without a token the container stops before any request.
    expect(await screen.findByText(/VITE_AUTH_TOKEN/)).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('mounts planned workouts at the SPA route', async () => {
    render(
      <MemoryRouter initialEntries={['/entrenos']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Próximas sesiones:/)).toBeInTheDocument();
    expect(document.querySelectorAll('main')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Entrenos' })).toBeInTheDocument();
    expect(
      screen.getByTestId('bottom-nav').querySelector('a[href="/entrenos"]'),
    ).toBeInTheDocument();
  });

  it('mounts the interactive calendar at /calendario inside the shell navigation', async () => {
    render(
      <MemoryRouter initialEntries={['/calendario']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Calendario' }, LAZY_TIMEOUT),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('bottom-nav').querySelector('a[href="/calendario"]'),
    ).toHaveTextContent('Calendario');
  });

  it('mounts race goals and exposes the mobile and desktop links', async () => {
    render(
      <MemoryRouter initialEntries={['/carreras']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Carreras' })).toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav').querySelector('a[href="/carreras"]')).toHaveTextContent(
      'Carreras',
    );
    expect(
      screen.getByRole('navigation', { name: 'Principal' }).querySelector('a[href="/carreras"]'),
    ).toHaveTextContent('Carreras');
  });

  it('mounts the dashboard page on /dashboard', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(
      await screen.findByTestId('period-selector', undefined, LAZY_TIMEOUT),
    ).toBeInTheDocument();
  });

  it('redirects the legacy /rendimiento route to /dashboard', async () => {
    render(
      <MemoryRouter initialEntries={['/rendimiento']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    expect(
      await screen.findByTestId('period-selector', undefined, LAZY_TIMEOUT),
    ).toBeInTheDocument();
  });

  it('keeps the dashboard inside the AppShell navigation', async () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <AppRoutes />
      </MemoryRouter>,
    );
    const nav = screen.getByTestId('bottom-nav');
    expect(nav.querySelector('a[href="/dashboard"]')).not.toBeNull();
  });
});
