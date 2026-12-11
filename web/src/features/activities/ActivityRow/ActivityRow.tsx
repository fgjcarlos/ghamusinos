// ActivityRow: one row of the activities grid. Wraps the row in a
// react-router-dom <Link> so the whole row is clickable (the entire
// surface is the navigation target). Issue 158.

import { Link } from 'react-router-dom';
import type { Activity } from '../../../lib/api/types';
import { formatDate, formatDuration, pgNumericToNumber } from '../format';
import { HRZoneBars } from '../HRZoneBars/HRZoneBars';
import styles from './ActivityRow.module.css';

function formatDistance(m: number | null): string {
  if (m === null) return '—';
  return `${(m / 1000).toFixed(1)} km`;
}

function formatElevation(m: number | null): string {
  if (m === null) return '—';
  return `${m.toFixed(0)} m`;
}

export interface ActivityRowProps {
  activity: Activity;
  /** Five HR-zone percentages. Undefined → HRZoneBars renders "Sin FC". */
  zones?: number[];
}

export function ActivityRow({ activity, zones }: ActivityRowProps) {
  const distanceM = pgNumericToNumber(activity.distance_meters);
  const elevationM = pgNumericToNumber(activity.elevation_gain_m);
  const href = `/actividades/${activity.external_id}`;

  return (
    <Link to={href} className={styles.row} data-testid="activity-row">
      <span className={styles.date}>{formatDate(activity.started_at)}</span>
      <span className={styles.name}>{activity.name}</span>
      <span className={styles.sport}>{activity.sport_type}</span>
      <span className={styles.distance}>{formatDistance(distanceM)}</span>
      <span className={styles.duration}>{formatDuration(activity.moving_seconds)}</span>
      <span className={styles.elevation}>{formatElevation(elevationM)}</span>
      <span className={styles.zones}>
        <HRZoneBars {...(zones !== undefined ? { zones } : {})} />
      </span>
    </Link>
  );
}
