import { describe, expect, it } from 'vitest';
import type { Race } from '../../lib/api/races';
import type { Workout } from '../../lib/api/workout-types';
import {
  addDays,
  daysBetween,
  formatKm,
  formatTargetDuration,
  localDate,
  nextRace,
  planFor,
  relativeDay,
} from './todayModel';

const w = (id: string, scheduled_on: string, status: Workout['status'] = 'planned') =>
  ({ id, scheduled_on, status, title: id }) as Workout;
const r = (id: string, race_date: string) => ({ id, race_date }) as Race;

describe('todayModel', () => {
  it('works with local civil dates', () => {
    expect(localDate(new Date(2026, 11, 11, 23, 30))).toBe('2026-12-11');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-11', '2027-01-05')).toBe(25);
  });

  it("splits today's sessions from the next planned one", () => {
    const plan = planFor(
      [
        w('later', '2026-12-14'),
        w('done', '2026-12-12', 'skipped'),
        w('now', '2026-12-11'),
        w('next', '2026-12-13'),
      ],
      '2026-12-11',
    );
    expect(plan.today.map((x) => x.id)).toEqual(['now']);
    expect(plan.next?.id).toBe('next');
    expect(planFor([], '2026-12-11')).toEqual({ today: [], next: null });
  });

  it('picks the closest race from today on', () => {
    expect(
      nextRace(
        [r('past', '2026-12-01'), r('far', '2027-05-01'), r('near', '2027-01-05')],
        '2026-12-11',
      )?.id,
    ).toBe('near');
    expect(nextRace([r('today', '2026-12-11')], '2026-12-11')?.id).toBe('today');
    expect(nextRace([r('past', '2026-12-01')], '2026-12-11')).toBeNull();
  });

  it('says dates the way a person would', () => {
    expect(relativeDay('2026-12-11', '2026-12-11')).toBe('hoy');
    expect(relativeDay('2026-12-12', '2026-12-11')).toBe('mañana');
    expect(relativeDay('2026-12-10', '2026-12-11')).toBe('ayer');
    expect(relativeDay('2026-12-13', '2026-12-11')).toBe('el domingo 13');
    expect(relativeDay('2026-12-08', '2026-12-11')).toBe('hace 3 días');
    expect(relativeDay('2027-01-05', '2026-12-11')).toBe('5 de enero');
  });

  it('formats planned durations and distances', () => {
    expect(formatTargetDuration(5400)).toBe('1 h 30 min');
    expect(formatTargetDuration(3600)).toBe('1 h');
    expect(formatTargetDuration(2700)).toBe('45 min');
    expect(formatKm(16000)).toBe('16 km');
    expect(formatKm(8500)).toBe('8,5 km');
  });
});
