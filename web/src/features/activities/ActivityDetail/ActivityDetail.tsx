// ActivityDetail: presentational detail page of one activity (issue #366).
// Header with the activity summary, the map and the elevation profile built
// from the activity streams, and the "Subidas clave" card. Hovering or
// focusing a climb previews it on the map and the profile; clicking pins it
// and zooms the map to it. The three views share one index space: the
// climb's position in `climbs`.

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ActivityClimb, ActivityClimbsReason } from '../../../lib/api/lab';
import { MetricTile } from '../../../ui';
import { ElevationProfile, projectTrack, type TrackPoint } from '../../gpx/ElevationProfile';
import { MapView, type LngLat } from '../../lab/MapView/MapView';
import { ActivityClimbs } from '../ActivityClimbs';
import { formatDate, formatDuration } from '../format';
import styles from './ActivityDetail.module.css';

export interface ActivitySummary {
  name: string;
  sportType: string;
  startedAt: string;
  distanceM: number | null;
  movingSeconds: number;
  elevationGainM: number | null;
  avgHr: number | null;
}

export interface ActivityTrack {
  /** [lng, lat] per stream sample. */
  coordinates: LngLat[];
  /** Cumulative distance and elevation per stream sample. */
  points: TrackPoint[];
}

export type TrackState =
  | { kind: 'loading' }
  | { kind: 'ready'; track: ActivityTrack }
  | { kind: 'needs-refresh'; message: string }
  | { kind: 'error'; message: string };

export type ClimbsState =
  | { kind: 'loading' }
  | { kind: 'ready'; climbs: ActivityClimb[]; reason?: ActivityClimbsReason | undefined }
  | { kind: 'error'; message: string };

export interface ActivityDetailProps {
  activity: ActivitySummary;
  track: TrackState;
  climbs: ClimbsState;
  onRefreshStreams?: () => void;
}

const PROFILE_WIDTH = 960;
const PROFILE_HEIGHT = 200;

export function ActivityDetail({ activity, track, climbs, onRefreshStreams }: ActivityDetailProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const active = hovered ?? selected;

  const trackData = track.kind === 'ready' ? track.track : null;
  const climbList = useMemo(() => (climbs.kind === 'ready' ? climbs.climbs : []), [climbs]);
  // Only climbs that fit the streams are drawn, so the band index on the
  // profile stays equal to the climb index.
  const drawable = useMemo(
    () =>
      trackData && climbList.every((c) => c.end_idx < trackData.coordinates.length)
        ? climbList
        : [],
    [trackData, climbList],
  );

  const highlights = useMemo(
    () => drawable.map((c) => trackData?.coordinates.slice(c.start_idx, c.end_idx + 1) ?? []),
    [drawable, trackData],
  );
  const projected = useMemo(
    () =>
      trackData
        ? projectTrack(
            trackData.points,
            drawable.map((c) => ({ start_idx: c.start_idx, end_idx: c.end_idx, gain_m: c.gain_m })),
            [],
            { width: PROFILE_WIDTH, height: PROFILE_HEIGHT },
          )
        : null,
    [trackData, drawable],
  );

  const toggle = (index: number | null) => setSelected((cur) => (cur === index ? null : index));

  return (
    <article className={styles.detail} data-testid="activity-detail">
      <header className={styles.header}>
        <Link to="/actividades" className={styles.back}>
          ← Actividades
        </Link>
        <h1 className={styles.title}>{activity.name}</h1>
        <p className={styles.meta}>
          {formatDate(activity.startedAt)} · {activity.sportType}
        </p>
        <div className={styles.metrics}>
          <MetricTile
            label="Distancia"
            value={activity.distanceM === null ? '—' : (activity.distanceM / 1000).toFixed(1)}
            {...(activity.distanceM === null ? {} : { unit: 'km' })}
          />
          <MetricTile label="Tiempo" value={formatDuration(activity.movingSeconds)} />
          <MetricTile
            label="Desnivel +"
            value={activity.elevationGainM === null ? '—' : Math.round(activity.elevationGainM)}
            {...(activity.elevationGainM === null ? {} : { unit: 'm' })}
          />
          <MetricTile
            label="FC media"
            value={activity.avgHr === null ? '—' : activity.avgHr}
            {...(activity.avgHr === null ? {} : { unit: 'ppm' })}
          />
        </div>
      </header>

      <div className={styles.climbs}>
        <ActivityClimbs
          climbs={climbList}
          reason={climbs.kind === 'ready' ? climbs.reason : undefined}
          loading={climbs.kind === 'loading'}
          error={climbs.kind === 'error' ? climbs.message : null}
          activeIndex={active}
          selectedIndex={selected}
          onHover={setHovered}
          onSelect={setSelected}
          {...(onRefreshStreams ? { onRefreshStreams } : {})}
        />
      </div>

      <section className={styles.map} aria-label="Recorrido">
        {track.kind === 'ready' ? (
          <MapView
            coordinates={track.track.coordinates}
            highlights={highlights}
            activeHighlight={active}
            focusHighlight={selected}
            onHighlightClick={toggle}
          />
        ) : (
          <TrackPlaceholder state={track} onRefreshStreams={onRefreshStreams} />
        )}
      </section>

      {projected && (
        <section className={styles.profile} aria-label="Perfil de elevación">
          <ElevationProfile
            projected={projected}
            width={PROFILE_WIDTH}
            height={PROFILE_HEIGHT}
            activeBand={active}
            onBandHover={setHovered}
            onBandClick={toggle}
          />
        </section>
      )}
    </article>
  );
}

function TrackPlaceholder({
  state,
  onRefreshStreams,
}: {
  state: Exclude<TrackState, { kind: 'ready' }>;
  onRefreshStreams: (() => void) | undefined;
}) {
  if (state.kind === 'loading') {
    return (
      <div className={styles.placeholder} role="status">
        Cargando recorrido…
      </div>
    );
  }
  return (
    <div className={styles.placeholder} role={state.kind === 'error' ? 'alert' : undefined}>
      <p>{state.message}</p>
      {state.kind === 'needs-refresh' && onRefreshStreams && (
        <button type="button" className={styles.linkButton} onClick={onRefreshStreams}>
          Importar recorrido desde Strava
        </button>
      )}
    </div>
  );
}
