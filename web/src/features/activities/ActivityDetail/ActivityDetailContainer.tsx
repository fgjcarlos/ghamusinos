// ActivityDetailContainer: data layer of /actividades/:id (issue #366).
// Loads the activity, its streams (map + profile) and its climbs (#365) in
// parallel. Only the activity is required: missing streams or a failed climbs
// request degrade their own section, never the page.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchActivityClimbs,
  fetchActivityStreams,
  refreshActivityStreams,
  type ActivityStreamsResponse,
} from '../../../lib/api/lab';
import { getActivity } from '../../../lib/api/strava';
import { ApiError, type Activity } from '../../../lib/api/types';
import { rawPointsToTrackPoints } from '../../gpx/rawPointsToTrackPoints';
import type { LngLat } from '../../lab/MapView/MapView';
import { pgNumericToNumber } from '../format';
import {
  ActivityDetail,
  type ActivitySummary,
  type ActivityTrack,
  type ClimbsState,
  type TrackState,
} from './ActivityDetail';
import styles from './ActivityDetail.module.css';

type PageState =
  | { kind: 'loading' }
  | { kind: 'no-token' }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; activity: ActivitySummary };

export interface ActivityDetailContainerProps {
  /** Strava activity id, as in /actividades/:id. */
  activityId: string;
}

export function ActivityDetailContainer({ activityId }: ActivityDetailContainerProps) {
  const token = import.meta.env.VITE_AUTH_TOKEN || '';
  const [page, setPage] = useState<PageState>({ kind: 'loading' });
  const [track, setTrack] = useState<TrackState>({ kind: 'loading' });
  const [climbs, setClimbs] = useState<ClimbsState>({ kind: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);
  // In-flight "Importar recorrido" request and its delayed reload. Both are
  // tied to the current activity and dropped when the id changes or the page
  // unmounts, so a late answer never lands on another activity.
  const refreshRef = useRef<{ controller: AbortController; timer?: number } | null>(null);

  useEffect(
    () => () => {
      const pending = refreshRef.current;
      refreshRef.current = null;
      if (!pending) return;
      pending.controller.abort();
      if (pending.timer !== undefined) window.clearTimeout(pending.timer);
    },
    [activityId],
  );

  useEffect(() => {
    if (!token) {
      setPage({ kind: 'no-token' });
      return;
    }
    let cancelled = false;
    setPage({ kind: 'loading' });
    getActivity(token, activityId)
      .then((activity) => {
        if (!cancelled) setPage({ kind: 'ready', activity: toSummary(activity) });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
          setPage({ kind: 'not-found' });
          return;
        }
        setPage({ kind: 'error', message: errorMessage(err, 'No se pudo cargar la actividad.') });
      });
    return () => {
      cancelled = true;
    };
  }, [token, activityId]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    setTrack({ kind: 'loading' });
    setClimbs({ kind: 'loading' });

    fetchActivityStreams(token, activityId, controller.signal)
      .then((resp) => setTrack(toTrackState(resp)))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 409) {
          setTrack({
            kind: 'needs-refresh',
            message: 'El recorrido GPS de esta actividad todavía no está importado.',
          });
          return;
        }
        setTrack({ kind: 'error', message: errorMessage(err, 'No se pudo cargar el recorrido.') });
      });

    fetchActivityClimbs(token, activityId, 3, controller.signal)
      .then((resp) => setClimbs({ kind: 'ready', climbs: resp.climbs, reason: resp.reason }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setClimbs({
          kind: 'error',
          message: errorMessage(err, 'No se pudieron calcular las subidas.'),
        });
      });

    return () => controller.abort();
  }, [token, activityId, reloadKey]);

  const refreshStreams = useCallback(async () => {
    refreshRef.current?.controller.abort();
    const pending: { controller: AbortController; timer?: number } = {
      controller: new AbortController(),
    };
    refreshRef.current = pending;
    setTrack({ kind: 'loading' });
    try {
      await refreshActivityStreams(token, activityId, pending.controller.signal);
      if (pending.controller.signal.aborted) return;
      setTrack({
        kind: 'needs-refresh',
        message: 'Importación en curso. Vuelve a cargar en unos segundos.',
      });
      // Give the import job a moment, then reload streams and climbs.
      pending.timer = window.setTimeout(() => {
        if (refreshRef.current === pending) refreshRef.current = null;
        setReloadKey((k) => k + 1);
      }, 5000);
    } catch (err: unknown) {
      if (pending.controller.signal.aborted) return;
      setTrack({ kind: 'error', message: errorMessage(err, 'No se pudo importar el recorrido.') });
    }
  }, [token, activityId]);

  switch (page.kind) {
    case 'loading':
      return (
        <div className={styles.placeholder} role="status">
          Cargando actividad…
        </div>
      );
    case 'no-token':
      return (
        <div className={styles.placeholder} role="alert">
          No se encontró token de autenticación. Configura VITE_AUTH_TOKEN en .env.
        </div>
      );
    case 'not-found':
      return (
        <div className={styles.placeholder} role="alert">
          No existe esta actividad o no es tuya.
        </div>
      );
    case 'error':
      return (
        <div className={styles.placeholder} role="alert">
          {page.message}
        </div>
      );
    case 'ready':
      return (
        <ActivityDetail
          activity={page.activity}
          track={track}
          climbs={climbs}
          onRefreshStreams={() => void refreshStreams()}
        />
      );
  }
}

function toSummary(a: Activity): ActivitySummary {
  return {
    name: a.name,
    sportType: a.sport_type,
    startedAt: a.started_at,
    distanceM: pgNumericToNumber(a.distance_meters),
    movingSeconds: a.moving_seconds,
    elevationGainM: pgNumericToNumber(a.elevation_gain_m),
    avgHr: a.avg_hr && a.avg_hr.valid ? a.avg_hr.int16 : null,
  };
}

/** Turns raw Strava streams into map coordinates and profile points. */
export function toTrackState(resp: ActivityStreamsResponse): TrackState {
  // Climb indices from the backend point into the raw streams, so samples
  // must keep their positions: a stream with any invalid point is treated as
  // missing (the backend does the same) instead of being filtered.
  const rawLatLng = Array.isArray(resp.streams.latlng) ? (resp.streams.latlng as unknown[]) : [];
  const latlng = rawLatLng.every(isLatLng) ? rawLatLng : [];
  const altitude = Array.isArray(resp.streams.altitude) ? (resp.streams.altitude as unknown[]) : [];
  if (latlng.length < 2) {
    return { kind: 'needs-refresh', message: 'Esta actividad no tiene recorrido GPS.' };
  }
  const track: ActivityTrack = {
    coordinates: latlng.map(([lat, lng]) => [lng, lat] as LngLat),
    points: rawPointsToTrackPoints(
      latlng.map(([lat, lng], i) => {
        const ele = altitude[i];
        return { lat, lng, ele: typeof ele === 'number' ? ele : null };
      }),
    ),
  };
  return { kind: 'ready', track };
}

function isLatLng(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return `Error ${err.status}: ${err.message}`;
  return fallback;
}
