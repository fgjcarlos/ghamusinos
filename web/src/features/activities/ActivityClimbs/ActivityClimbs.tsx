// ActivityClimbs: "Subidas clave" card of the activity detail (issue #366).
// Lists the climbs with the most D+ of one activity (GET
// /activities/{id}/climbs, issue #365). Each climb is a toggle button:
// hover/focus previews it on the map and the profile, click pins it.
// Pure presentational; the container owns fetching and selection state.

import { useId } from 'react';
import type { ActivityClimb, ActivityClimbsReason } from '../../../lib/api/lab';
import { Button } from '../../../ui/Button';
import { formatDuration } from '../format';
import styles from './ActivityClimbs.module.css';

export interface ActivityClimbsProps {
  climbs: ActivityClimb[];
  reason?: ActivityClimbsReason | undefined;
  loading?: boolean;
  error?: string | null;
  /** Climb index emphasised (hovered here or on the map/profile). */
  activeIndex?: number | null;
  /** Climb index pinned by a click. */
  selectedIndex?: number | null;
  onHover?: (index: number | null) => void;
  onSelect?: (index: number | null) => void;
  /** Offered when the activity has no GPS streams yet. */
  onRefreshStreams?: () => void;
}

const REASON_COPY: Record<ActivityClimbsReason, string> = {
  streams_unavailable: 'Esta actividad todavía no tiene el recorrido GPS importado.',
  no_altitude: 'La actividad no tiene datos de altitud (cinta, o un reloj sin altímetro).',
  no_climbs: 'No hay ninguna subida de más de 30 m de desnivel positivo.',
};

export function ActivityClimbs({
  climbs,
  reason,
  loading = false,
  error = null,
  activeIndex = null,
  selectedIndex = null,
  onHover,
  onSelect,
  onRefreshStreams,
}: ActivityClimbsProps) {
  const idPrefix = useId();
  const maxGain = Math.max(1, ...climbs.map((c) => c.gain_m));

  return (
    <section className={styles.card} aria-labelledby="activity-climbs-title">
      <header className={styles.header}>
        <h2 id="activity-climbs-title" className={styles.title}>
          Subidas clave
        </h2>
        <p className={styles.subtitle}>Dónde estuvo el desnivel positivo</p>
      </header>

      {loading ? (
        <p role="status" className={styles.message}>
          Calculando subidas…
        </p>
      ) : error ? (
        <p role="alert" className={styles.message}>
          {error}
        </p>
      ) : climbs.length === 0 ? (
        <div className={styles.empty} data-testid="activity-climbs-empty">
          <p className={styles.message}>
            {reason ? REASON_COPY[reason] : 'No se detectaron subidas.'}
          </p>
          {reason === 'streams_unavailable' && onRefreshStreams && (
            <Button variant="secondary" onClick={onRefreshStreams}>
              Importar recorrido
            </Button>
          )}
        </div>
      ) : (
        <ol className={styles.list}>
          {climbs.map((c, i) => {
            const selected = selectedIndex === i;
            const active = activeIndex === i || selected;
            return (
              <li key={`${c.start_idx}-${c.end_idx}`}>
                <button
                  type="button"
                  className={styles.item}
                  data-active={active || undefined}
                  aria-pressed={selected}
                  aria-describedby={`${idPrefix}-stats-${i}`}
                  aria-label={`Subida ${c.rank}: ${Math.round(c.gain_m)} metros de desnivel positivo, del kilómetro ${c.start_km.toFixed(1)} al ${c.end_km.toFixed(1)}`}
                  onMouseEnter={() => onHover?.(i)}
                  onMouseLeave={() => onHover?.(null)}
                  onFocus={() => onHover?.(i)}
                  onBlur={() => onHover?.(null)}
                  onClick={() => onSelect?.(selected ? null : i)}
                >
                  <span className={styles.rank} aria-hidden="true">
                    {c.rank}
                  </span>
                  <span className={styles.body}>
                    <span className={styles.headline}>
                      <span className={styles.gain}>+{Math.round(c.gain_m)} m</span>
                      <span className={styles.range}>
                        km {c.start_km.toFixed(1)} → {c.end_km.toFixed(1)}
                      </span>
                    </span>
                    <span className={styles.bar} aria-hidden="true">
                      <span
                        className={styles.barFill}
                        style={{ width: `${(c.gain_m / maxGain) * 100}%` }}
                      />
                    </span>
                    <span className={styles.stats} id={`${idPrefix}-stats-${i}`}>
                      <Stat label="Distancia" value={`${(c.distance_m / 1000).toFixed(2)} km`} />
                      <Stat label="Pend. media" value={`${c.avg_slope_pct.toFixed(1)} %`} />
                      <Stat label="Pend. máx." value={`${c.max_slope_pct.toFixed(1)} %`} />
                      <Stat
                        label="Tiempo"
                        value={c.duration_s === null ? '—' : formatDuration(c.duration_s)}
                      />
                      <Stat label="VAM" value={c.vam === null ? '—' : `${Math.round(c.vam)} m/h`} />
                      <Stat
                        label="FC media"
                        value={
                          c.avg_hr === null
                            ? '—'
                            : `${Math.round(c.avg_hr)}${c.max_hr === null ? '' : ` · ${Math.round(c.max_hr)}`}`
                        }
                      />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// Spans, not <dl>: a button may only hold phrasing content. Each stat is
// read as "label: value" through the button's aria-describedby.
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <span className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.visuallyHidden}>: </span>
      <span className={styles.statValue}>{value}</span>
      <span className={styles.visuallyHidden}>. </span>
    </span>
  );
}
