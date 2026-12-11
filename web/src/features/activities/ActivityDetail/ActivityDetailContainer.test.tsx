// Data layer of /actividades/:id (issue #366).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiError, type Activity } from '../../../lib/api/types';
import * as lab from '../../../lib/api/lab';
import * as strava from '../../../lib/api/strava';
import { ActivityDetailContainer, toTrackState } from './ActivityDetailContainer';

vi.mock('../../lab/MapView/MapView', () => ({
  MapView: () => <div data-testid="map-view" />,
}));
vi.mock('../../../lib/api/lab', () => ({
  fetchActivityStreams: vi.fn(),
  fetchActivityClimbs: vi.fn(),
  refreshActivityStreams: vi.fn(),
}));
vi.mock('../../../lib/api/strava', () => ({ getActivity: vi.fn() }));

const ACTIVITY = {
  name: 'Tirada larga',
  sport_type: 'TrailRun',
  started_at: '2026-11-30T08:00:00Z',
  moving_seconds: 3600,
  distance_meters: { bigint: '12000', exp: 0, sign: 1, valid: true },
  elevation_gain_m: { bigint: '640', exp: 0, sign: 1, valid: true },
  avg_hr: { int16: 145, valid: true },
} as unknown as Activity;

const STREAMS = {
  activity_id: 'a',
  started_at: '2026-11-30T08:00:00Z',
  streams: {
    latlng: [
      [42, -8],
      [42.001, -8],
      [42.002, -8],
    ],
    altitude: [100, 140, 180],
    time: [0, 10, 20],
  },
};

function renderContainer() {
  return render(
    <MemoryRouter>
      <ActivityDetailContainer activityId="123" />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.stubEnv('VITE_AUTH_TOKEN', 'tok');
  vi.mocked(strava.getActivity).mockResolvedValue(ACTIVITY);
  vi.mocked(lab.fetchActivityStreams).mockResolvedValue(STREAMS);
  vi.mocked(lab.fetchActivityClimbs).mockResolvedValue({
    activity_id: 'a',
    climbs: [],
    reason: 'no_climbs',
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('ActivityDetailContainer', () => {
  it('loads the activity, its streams and its top 3 climbs', async () => {
    renderContainer();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tirada larga' }),
    ).toBeInTheDocument();
    expect(await screen.findByTestId('map-view')).toBeInTheDocument();
    expect(await screen.findByText(/No hay ninguna subida/)).toBeInTheDocument();
    expect(strava.getActivity).toHaveBeenCalledWith('tok', '123');
    expect(lab.fetchActivityClimbs).toHaveBeenCalledWith('tok', '123', 3, expect.any(AbortSignal));
  });

  it('shows not found for a missing or foreign activity', async () => {
    vi.mocked(strava.getActivity).mockRejectedValue(new ApiError(404, 'activity not found'));
    renderContainer();
    expect(await screen.findByRole('alert')).toHaveTextContent('No existe esta actividad');
  });

  it('maps a 409 on streams to the import action and keeps the page', async () => {
    vi.mocked(lab.fetchActivityStreams).mockRejectedValue(new ApiError(409, 'missing time'));
    renderContainer();
    expect(
      await screen.findByRole('button', { name: 'Importar recorrido desde Strava' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tirada larga');
  });

  it('drops an in-flight import when the user opens another activity', async () => {
    vi.mocked(lab.fetchActivityStreams).mockRejectedValueOnce(new ApiError(409, 'missing'));
    let resolveRefresh: (
      v: Awaited<ReturnType<typeof lab.refreshActivityStreams>>,
    ) => void = () => {};
    vi.mocked(lab.refreshActivityStreams).mockImplementation(
      () => new Promise((resolve) => (resolveRefresh = resolve)),
    );
    const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
    const { rerender } = renderContainer();
    fireEvent.click(await screen.findByRole('button', { name: 'Importar recorrido desde Strava' }));
    const signal = vi.mocked(lab.refreshActivityStreams).mock.calls[0]?.[2];
    rerender(
      <MemoryRouter>
        <ActivityDetailContainer activityId="456" />
      </MemoryRouter>,
    );
    expect(signal?.aborted).toBe(true);
    resolveRefresh({} as Awaited<ReturnType<typeof lab.refreshActivityStreams>>);
    expect(await screen.findByTestId('map-view')).toBeInTheDocument();
    await waitFor(() =>
      expect(lab.fetchActivityStreams).toHaveBeenLastCalledWith(
        'tok',
        '456',
        expect.any(AbortSignal),
      ),
    );
    expect(screen.queryByText(/Importación en curso/)).not.toBeInTheDocument();
    expect(setTimeoutSpy.mock.calls.some(([, ms]) => ms === 5000)).toBe(false);
    setTimeoutSpy.mockRestore();
  });

  it('isolates a climbs failure to the card', async () => {
    vi.mocked(lab.fetchActivityClimbs).mockRejectedValue(new ApiError(500, 'boom'));
    renderContainer();
    expect(await screen.findByText('Error 500: boom')).toBeInTheDocument();
    expect(await screen.findByTestId('map-view')).toBeInTheDocument();
  });

  it('asks for a token when none is configured', async () => {
    vi.stubEnv('VITE_AUTH_TOKEN', '');
    renderContainer();
    expect(await screen.findByRole('alert')).toHaveTextContent('VITE_AUTH_TOKEN');
  });
});

describe('toTrackState', () => {
  it('builds [lng, lat] coordinates and cumulative profile points', () => {
    const state = toTrackState(STREAMS);
    expect(state.kind).toBe('ready');
    if (state.kind !== 'ready') return;
    expect(state.track.coordinates[0]).toEqual([-8, 42]);
    expect(state.track.points).toHaveLength(3);
    expect(state.track.points[0]).toEqual({ distance_m: 0, elevation_m: 100 });
    expect(state.track.points[2]?.distance_m).toBeCloseTo(222.4, 0);
    expect(state.track.points[2]?.elevation_m).toBe(180);
  });

  it('keeps points without altitude as gaps', () => {
    const state = toTrackState({ ...STREAMS, streams: { latlng: STREAMS.streams.latlng } });
    expect(state.kind).toBe('ready');
    if (state.kind !== 'ready') return;
    expect(state.track.points.every((p) => p.elevation_m === null)).toBe(true);
  });

  it('rejects a track with invalid points instead of shifting climb indices', () => {
    const latlng = [[42, -8], null, [42.002, -8]];
    expect(toTrackState({ ...STREAMS, streams: { ...STREAMS.streams, latlng } }).kind).toBe(
      'needs-refresh',
    );
  });

  it('asks to import when there is no GPS track', () => {
    expect(toTrackState({ ...STREAMS, streams: { latlng: [] } }).kind).toBe('needs-refresh');
  });
});
