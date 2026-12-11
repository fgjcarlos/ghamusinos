// ProfileBand: vertical highlight rectangle for climbs and risk zones.
// Issue 156. Renders an SVG <rect> positioned and sized by the band
// metadata. The visual treatment (color, opacity) lives in CSS.

import type { ProjectedBand } from './projectTrack';
import styles from './ProfileBand.module.css';

export interface ProfileBandProps {
  band: ProjectedBand;
  /** y coordinate of the band's top edge. Defaults to PADDING.top. */
  y?: number;
  /** Band height. Should equal the plot height. */
  height: number;
  /** Optional human-readable label, exposed as aria-label and <title>. */
  label?: string;
  /** Emphasise the band (selected or hovered elsewhere on the page). */
  active?: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onClick?: () => void;
}

const DEFAULT_BAND_TOP = 12;

export function ProfileBand({
  band,
  y = DEFAULT_BAND_TOP,
  height,
  label,
  active = false,
  onMouseEnter,
  onMouseLeave,
  onClick,
}: ProfileBandProps) {
  const base = band.type === 'climb' ? styles.climb : styles.risk;
  const className = [base, active ? styles.active : '', onClick ? styles.interactive : '']
    .filter(Boolean)
    .join(' ');
  return (
    <rect
      x={band.x}
      y={y}
      width={band.width}
      height={height}
      className={className}
      role="img"
      aria-label={label}
      data-active={active || undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      <title>{label}</title>
    </rect>
  );
}
