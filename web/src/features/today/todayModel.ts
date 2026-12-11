// Pure helpers of the "Hoy" screen (issue #369): which session is today's,
// which one comes next, which race is the next one, and how to say it.

import type { Race } from '../../lib/api/races';
import type { Workout } from '../../lib/api/workout-types';

/** Local civil date as YYYY-MM-DD (the format of scheduled_on). */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). */
export function daysBetween(from: string, to: string): number {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

export interface TodayPlan {
  today: Workout[];
  next: Workout | null;
}

/** Today's sessions, and the first planned one after today. */
export function planFor(workouts: Workout[], today: string): TodayPlan {
  const sorted = [...workouts].sort((a, b) => a.scheduled_on.localeCompare(b.scheduled_on));
  return {
    today: sorted.filter((w) => w.scheduled_on === today),
    next: sorted.find((w) => w.scheduled_on > today && w.status === 'planned') ?? null,
  };
}

export function nextRace(races: Race[], today: string): Race | null {
  return (
    [...races]
      .filter((r) => r.race_date >= today)
      .sort((a, b) => a.race_date.localeCompare(b.race_date))[0] ?? null
  );
}

/** "hoy", "mañana", "ayer", "el sábado 13", "en 25 días"… */
export function relativeDay(date: string, today: string): string {
  const diff = daysBetween(today, date);
  if (diff === 0) return 'hoy';
  if (diff === 1) return 'mañana';
  if (diff === -1) return 'ayer';
  const d = new Date(`${date}T12:00:00`);
  if (diff > 1 && diff < 7) {
    return `el ${d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric' })}`;
  }
  if (diff < -1 && diff > -7) return `hace ${-diff} días`;
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
}

/** Planned durations read as "1 h 30 min" / "45 min". */
export function formatTargetDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "18 km", "8,5 km". */
export function formatKm(meters: number): string {
  const km = meters / 1000;
  return `${km.toLocaleString('es-ES', { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

export function formatLongDate(d: Date): string {
  return d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}
