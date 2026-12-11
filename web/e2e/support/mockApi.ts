// Simulated API for the end-to-end tests: realistic lists so pages render
// their populated layouts (cards, tables, toolbars), not just empty states.
// Dates are relative to the real "today" so "Hoy" and the calendar show data.

import type { Page } from '@playwright/test';

const uuid = (n: number) => ({ bytes: `AAAAAAAAAAAAAAAAAAAAA${n}==`, valid: true });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};
const numeric = (value: number) => ({ bigint: String(value), exp: 0, sign: 1, valid: true });

export const TODAY = iso(new Date());

export const activities = Array.from({ length: 8 }, (_, i) => ({
  id: uuid(i),
  user_id: uuid(9),
  external_source: 'strava',
  external_id: 9000 + i,
  name: ['Tirada larga por la sierra con amigos del club', 'Rodaje suave', 'Series en cuesta'][
    i % 3
  ],
  sport_type: i % 2 ? 'TrailRun' : 'Run',
  started_at: addDays(-i).toISOString(),
  elapsed_seconds: 5400 + i * 300,
  moving_seconds: 5100 + i * 300,
  distance_meters: numeric(18000 + i * 1000),
  elevation_gain_m: numeric(850 + i * 40),
  avg_hr: { int16: 148, valid: true },
  max_hr: { int16: 176, valid: true },
  avg_power: null,
  raw_payload: null,
  created_at: addDays(-i).toISOString(),
  updated_at: addDays(-i).toISOString(),
}));

const workoutTypes = ['tirada_larga', 'series', 'rodaje', 'cuestas', 'recuperacion'] as const;
export const workouts = Array.from({ length: 10 }, (_, i) => ({
  id: `w${i}`,
  scheduled_on: iso(addDays(i - 3)),
  title: ['Tirada larga con desnivel', 'Series 6×800 m', 'Rodaje regenerativo'][i % 3],
  notes: '',
  workout_type: workoutTypes[i % workoutTypes.length],
  target_duration_sec: 3600 + i * 600,
  target_distance_m: 10000 + i * 2000,
  target_elevation_gain_m: 300 + i * 100,
  target_intensity: 'z2',
  status: i < 3 ? 'completed' : 'planned',
  activity_id: null,
  race_id: null,
}));

export const races = [
  {
    id: 'r1',
    name: 'Ultra Trail Serra do Courel',
    race_date: iso(addDays(60)),
    distance_m: 72000,
    elevation_gain_m: 4200,
    priority: 'A',
  },
  {
    id: 'r2',
    name: 'Trail de Os Ancares',
    race_date: iso(addDays(25)),
    distance_m: 28000,
    elevation_gain_m: 1600,
    priority: 'B',
  },
].map((r) => ({
  ...r,
  notes: '',
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
}));

const tracks = Array.from({ length: 4 }, (_, i) => ({
  track: {
    id: uuid(i),
    user_id: uuid(9),
    name: ['Courel — vuelta larga', 'Subida al Pico Cuiña', 'Ancares integral', 'Cañón del Sil'][i],
    file_hash: `h${i}`,
    file_size_bytes: 120000,
    points: [],
    track_type: 'route',
    uploaded_at: addDays(-i * 5).toISOString(),
  },
  analysis: {
    distance_m: 21000 + i * 5000,
    moving_time_s: 9000,
    d_plus_m: 1200 + i * 300,
    d_minus_m: 1200 + i * 300,
    max_elevation_m: 1600,
    min_elevation_m: 400,
    elevation_coverage: 1,
    avg_slope_pct: 8,
    max_slope_pct: 32,
    effort_index: 42,
    itra_points: 2,
    leg_breaker_index: 0.4,
    estimated_vam: 700,
    difficulty_score: 60,
    difficulty_label: (['easy', 'moderate', 'hard', 'extreme'] as const)[i],
    runnability_pct: 70,
  },
}));

const page = <T>(data: T[]) => ({
  data,
  total: data.length,
  limit: 20,
  offset: 0,
  has_next: false,
});

/** Answers every /api call; anything not listed here gets a 404 problem. */
export async function mockApi(p: Page) {
  await p.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ status: 204, body: '' }),
  );
  // Only the server's /api: a glob like **/api/** would also catch Vite's
  // own modules (/src/lib/api/…).
  await p.route(
    (url) => url.pathname.startsWith('/api/'),
    (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      const json = (body: unknown) => route.fulfill({ json: body });
      if (path === '/api/config') return json({ auth: { mode: 'disabled' } });
      if (path === '/api/v1/me')
        return json({
          id: 'u',
          email: 'corredora@example.com',
          display_name: 'Corredora',
          invite_status: 'active',
        });
      if (path === '/api/v1/activities')
        return json({ data: activities, page: 1, total: 8, has_next: false });
      const detail = /^\/api\/v1\/activities\/(\d+)$/.exec(path);
      const activity = detail && activities.find((a) => String(a.external_id) === detail[1]);
      if (activity) return json(activity);
      if (path === '/api/v1/workouts') return json(page(workouts));
      if (path === '/api/v1/workouts/calendar-activities')
        return json({
          activities: activities.map((a) => ({
            id: String(a.external_id),
            name: a.name,
            sport_type: a.sport_type,
            started_at: a.started_at,
            scheduled_on: a.started_at.slice(0, 10),
            distance_m: 18000,
            moving_seconds: a.moving_seconds,
            elevation_gain_m: 850,
          })),
        });
      if (path === '/api/v1/workouts/compare') return json({ periods: [] });
      if (path === '/api/v1/races') return json(page(races));
      if (path === '/api/v1/gpx/' || path === '/api/v1/gpx') return json({ ...page(tracks) });
      if (path === '/api/v1/blocks') return json(page([]));
      if (path === '/api/v1/reports') return json(page([]));
      if (path === '/api/v1/sync/status')
        return route.fulfill({ status: 404, json: { status: 404 } });
      if (path === '/api/v1/me/tokens' && route.request().method() === 'POST')
        return route.fulfill({
          status: 201,
          json: {
            id: 'tok9',
            name: 'Móvil',
            prefix: 'ghm_Q1w2',
            scope: 'read',
            expires_at: '2027-03-11T00:00:00Z',
            last_used_at: null,
            revoked_at: null,
            created_at: '2026-12-11T00:00:00Z',
            // Fake, low-entropy on purpose: secret scanners must not flag it.
            secret: `ghm_${'x'.repeat(43)}`,
          },
        });
      if (path === '/api/v1/me/tokens')
        return json({
          items: [
            {
              id: 'tok1',
              name: 'Claude Code en el portátil con un nombre largo',
              prefix: 'ghm_AbCd',
              scope: 'write',
              expires_at: '2099-03-01T00:00:00Z',
              last_used_at: '2026-12-10T09:00:00Z',
              revoked_at: null,
              created_at: '2026-12-01T00:00:00Z',
            },
            {
              id: 'tok2',
              name: 'Desktop',
              prefix: 'ghm_XyZw',
              scope: 'read',
              expires_at: null,
              last_used_at: null,
              revoked_at: '2026-12-05T00:00:00Z',
              created_at: '2026-11-01T00:00:00Z',
            },
          ],
        });
      if (path === '/api/v1/me/preferences')
        return json({
          hr_max: 186,
          lthr: 168,
          ftp: null,
          level: 'intermediate',
          timezone: 'Europe/Madrid',
          ai_enabled: false,
        });
      if (path === '/api/v1/ai/status') return json({ global: 'unavailable', user_enabled: false });
      return route.fulfill({ status: 404, json: { title: 'Not Found', status: 404 } });
    },
  );
}
