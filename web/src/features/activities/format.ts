// Formatters shared by the activities list and the activity detail.

import type { PgTypeNumeric } from '../../lib/api/types';

export function pgNumericToNumber(n: PgTypeNumeric | null): number | null {
  if (!n || !n.valid) return null;
  return Number(BigInt(n.bigint)) * Math.pow(10, -n.exp) * n.sign;
}

/** `h:mm:ss`, or `m:ss` under an hour. */
export function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
