import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as racesApi from '../../lib/api/races';
import * as stravaApi from '../../lib/api/strava';
import { ApiError, type Activity } from '../../lib/api/types';
import type { Workout } from '../../lib/api/workout-types';
import * as workoutsApi from '../../lib/api/workouts';
import { TodayContainer } from './TodayContainer';

vi.mock('../../lib/api/workouts', () => ({ listWorkouts: vi.fn() }));
vi.mock('../../lib/api/strava', () => ({ listActivities: vi.fn() }));
vi.mock('../../lib/api/races', () => ({ listRaces: vi.fn() }));

const NOW = new Date(2026, 11, 11, 9, 0);

const workout = (over: Partial<Workout>): Workout => ({
  id: 'w1',
  scheduled_on: '2026-12-11',
  title: 'Series 6×800 m',
  notes: 'Calentar 20 min antes.',
  workout_type: 'series',
  target_duration_sec: 4200,
  target_distance_m: 12000,
  target_elevation_gain_m: null,
  target_intensity: 'z4',
  status: 'planned',
  activity_id: null,
  ...over,
});

const activity = {
  id: { bytes: 'x', valid: true },
  external_id: 777,
  name: 'Tirada por O Courel',
  sport_type: 'TrailRun',
  started_at: '2026-12-10T08:00:00Z',
  moving_seconds: 5400,
  distance_meters: { bigint: '21000', exp: 0, sign: 1, valid: true },
  elevation_gain_m: { bigint: '950', exp: 0, sign: 1, valid: true },
  avg_hr: { int16: 151, valid: true },
} as unknown as Activity;

const race = {
  id: 'r1',
  name: 'Trail de Os Ancares',
  race_date: '2027-01-05',
  distance_m: 28000,
  elevation_gain_m: 1600,
  priority: 'A',
} as unknown as racesApi.Race;

const page = <T,>(data: T[]) => ({
  data,
  total: data.length,
  limit: 50,
  offset: 0,
  has_next: false,
});

function renderToday() {
  return render(
    <MemoryRouter>
      <TodayContainer now={NOW} />
    </MemoryRouter>,
  );
}

const section = (name: string) =>
  screen.getByRole('heading', { name }).closest('section') as HTMLElement;

beforeEach(() => {
  vi.mocked(workoutsApi.listWorkouts).mockResolvedValue(page([workout({})]) as never);
  vi.mocked(stravaApi.listActivities).mockResolvedValue({
    data: [activity],
    page: 1,
    total: 1,
    has_next: false,
  } as never);
  vi.mocked(racesApi.listRaces).mockResolvedValue(page([race]) as never);
});

describe('TodayContainer', () => {
  it("shows today's session, the last activity and the next race", async () => {
    renderToday();
    expect(screen.getByRole('heading', { level: 1, name: 'Hoy' })).toBeInTheDocument();
    expect(screen.getByText('viernes, 11 de diciembre')).toBeInTheDocument();

    expect(await within(section('Entreno')).findByText('Series 6×800 m')).toBeInTheDocument();
    expect(within(section('Entreno')).getByText('1 h 10 min')).toBeInTheDocument();
    expect(within(section('Entreno')).getByText('Z4')).toBeInTheDocument();
    expect(workoutsApi.listWorkouts).toHaveBeenCalledWith(
      '2026-12-11',
      '2026-12-25',
      50,
      0,
      expect.any(AbortSignal),
    );

    const last = within(section('Última actividad'));
    expect(await last.findByText('Tirada por O Courel')).toBeInTheDocument();
    expect(last.getByRole('link')).toHaveAttribute('href', '/actividades/777');
    expect(last.getByText('TrailRun · ayer')).toBeInTheDocument();
    expect(last.getByText('21 km')).toBeInTheDocument();
    expect(last.getByText('151 ppm')).toBeInTheDocument();

    const next = within(section('Próxima carrera'));
    expect(await next.findByText('Trail de Os Ancares')).toBeInTheDocument();
    expect(next.getByText('Faltan 25 días')).toBeInTheDocument();
    expect(next.getByRole('link')).toHaveAttribute('href', '/carreras/r1');
  });

  it('says it is a rest day and names the next session', async () => {
    vi.mocked(workoutsApi.listWorkouts).mockResolvedValue(
      page([workout({ scheduled_on: '2026-12-12', title: 'Rodaje suave' })]) as never,
    );
    renderToday();
    expect(await screen.findByText('Hoy toca descanso.')).toBeInTheDocument();
    expect(section('Entreno')).toHaveTextContent('Próximo: Rodaje suave, mañana.');
  });

  it('offers a way forward when there is nothing yet', async () => {
    vi.mocked(workoutsApi.listWorkouts).mockResolvedValue(page([]) as never);
    vi.mocked(stravaApi.listActivities).mockResolvedValue({
      data: [],
      page: 1,
      total: 0,
      has_next: false,
    } as never);
    vi.mocked(racesApi.listRaces).mockResolvedValue(page([]) as never);
    renderToday();
    expect(await screen.findByRole('link', { name: 'Planificar un entreno' })).toHaveAttribute(
      'href',
      '/entrenos',
    );
    expect(await screen.findByRole('link', { name: 'tu perfil' })).toHaveAttribute(
      'href',
      '/perfil',
    );
    expect(await screen.findByRole('link', { name: 'Añade un objetivo' })).toHaveAttribute(
      'href',
      '/carreras',
    );
  });

  it('keeps the other sections when one request fails', async () => {
    vi.mocked(racesApi.listRaces).mockRejectedValue(new ApiError(500, 'boom'));
    renderToday();
    expect(
      await screen.findByText('No se pudo cargar la próxima carrera. Error 500.'),
    ).toHaveAttribute('role', 'alert');
    expect(await screen.findByText('Tirada por O Courel')).toBeInTheDocument();
    expect(await screen.findByText('Series 6×800 m')).toBeInTheDocument();
  });
});
