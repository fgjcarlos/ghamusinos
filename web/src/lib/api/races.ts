import { apiFetch } from './http';
import { ApiError } from './types';
import { listGpxTracks } from './gpx';
import type { WorkoutStatus } from './workout-types';

export type Priority = 'A' | 'B' | 'C';
export interface RaceInput {
  name: string;
  race_date: string;
  distance_m: number;
  elevation_gain_m: number;
  priority: Priority;
  notes: string;
}
export interface Race extends RaceInput {
  id: string;
  created_at: string;
  updated_at: string;
}
export interface RaceDetail extends Race {
  tracks: { id: string; name: string }[];
  sessions: { id: string; title: string; scheduled_on: string; status: WorkoutStatus }[];
}
export interface RaceProgress {
  orientative: boolean;
  as_of: string;
  window_start: string;
  days_remaining: number;
  weeks_remaining: number;
  past: boolean;
  sessions: Record<WorkoutStatus | 'total', number>;
  activity_count: number;
  distance_m: number;
  elevation_gain_m: number;
  target_distance_m: number;
  target_elevation_gain_m: number;
  load: { day: string; ctl: number; atl: number; tsb: number }[];
}
interface RacePage {
  data: Race[];
  total: number;
  limit: number;
  offset: number;
  has_next: boolean;
}

const base = '/api/v1/races';
const racePath = (id: string) => `${base}/${encodeURIComponent(id)}`;

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  const res = await apiFetch(path, { ...init, headers });
  if (!res.ok) throw new ApiError(res.status, `HTTP ${res.status}`);
  return res.status === 204 ? (undefined as T) : (res.json() as Promise<T>);
}

const options = (signal?: AbortSignal): RequestInit => (signal ? { signal } : {});
export const listRaces = (limit = 20, offset = 0, signal?: AbortSignal) =>
  request<RacePage>(`${base}?limit=${limit}&offset=${offset}`, options(signal));
export const getRace = (id: string, signal?: AbortSignal) =>
  request<RaceDetail>(racePath(id), options(signal));
export const getRaceProgress = (id: string, signal?: AbortSignal) =>
  request<RaceProgress>(`${racePath(id)}/progress`, options(signal));
export const saveRace = (input: RaceInput, id?: string) =>
  request<Race>(id ? racePath(id) : base, {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(input),
  });
export const deleteRace = (id: string) => request<void>(racePath(id), { method: 'DELETE' });
export const setRaceTrack = (id: string, trackId: string, attached: boolean) =>
  request<void>(`${racePath(id)}/tracks/${encodeURIComponent(trackId)}`, {
    method: attached ? 'PUT' : 'DELETE',
  });

/** Walks every page; stops on a short or final page so a bad total cannot loop. */
async function listAll<T>(
  page: (offset: number, signal: AbortSignal) => Promise<{ data: T[]; has_next: boolean }>,
  signal: AbortSignal,
): Promise<T[]> {
  const items: T[] = [];
  for (;;) {
    const result = await page(items.length, signal);
    items.push(...result.data);
    if (signal.aborted || !result.has_next || !result.data.length) return items;
  }
}

export const listRaceOptions = (signal: AbortSignal) =>
  listAll((offset, signal) => listRaces(100, offset, signal), signal);

export interface RaceTrackOption {
  id: string;
  name: string;
}

/** GPX list rows wrap ids in pgtype, so normalise to the dashed UUID the races API takes. */
export const listRaceTrackOptions = async (signal: AbortSignal) => {
  const rows = await listAll((offset) => listGpxTracks(100, offset), signal);
  return rows.map<RaceTrackOption>(({ track }) => ({
    id: typeof track.id === 'string' ? track.id : track.id.bytes,
    name: track.name,
  }));
};
