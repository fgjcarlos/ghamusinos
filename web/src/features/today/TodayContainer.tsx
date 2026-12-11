// TodayContainer: data layer of /hoy (issue #369). Three independent
// requests (two weeks of sessions, the last activity, the races), each
// feeding its own section so one failure never blanks the screen.

import { useEffect, useMemo, useState } from 'react';
import { listRaces, type Race } from '../../lib/api/races';
import { listActivities } from '../../lib/api/strava';
import { ApiError, type Activity } from '../../lib/api/types';
import { listWorkouts } from '../../lib/api/workouts';
import { pgNumericToNumber } from '../activities/format';
import { TodayPage, type LastActivity, type Section } from './TodayPage';
import { addDays, localDate, nextRace, planFor, type TodayPlan } from './todayModel';

function message(err: unknown): string {
  return err instanceof ApiError ? `Error ${err.status}.` : 'Revisa la conexión.';
}

function toLastActivity(a: Activity): LastActivity {
  return {
    id: String(a.external_id),
    name: a.name,
    date: localDate(new Date(a.started_at)),
    sportType: a.sport_type,
    distanceM: pgNumericToNumber(a.distance_meters),
    movingSeconds: a.moving_seconds,
    elevationGainM: pgNumericToNumber(a.elevation_gain_m),
    avgHr: a.avg_hr && a.avg_hr.valid ? a.avg_hr.int16 : null,
  };
}

export function TodayContainer({ now = new Date() }: { now?: Date }) {
  const today = useMemo(() => localDate(now), [now]);
  const [plan, setPlan] = useState<Section<TodayPlan>>({ kind: 'loading' });
  const [activity, setActivity] = useState<Section<LastActivity | null>>({ kind: 'loading' });
  const [race, setRace] = useState<Section<Race | null>>({ kind: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const live = () => !controller.signal.aborted;

    listWorkouts(today, addDays(today, 14), 50, 0, controller.signal)
      .then((page) => live() && setPlan({ kind: 'ready', value: planFor(page.data, today) }))
      .catch((err: unknown) => live() && setPlan({ kind: 'error', message: message(err) }));

    listActivities(1, 1)
      .then((page) => {
        const first = page.data[0];
        if (live()) setActivity({ kind: 'ready', value: first ? toLastActivity(first) : null });
      })
      .catch((err: unknown) => live() && setActivity({ kind: 'error', message: message(err) }));

    listRaces(100, 0, controller.signal)
      .then((page) => live() && setRace({ kind: 'ready', value: nextRace(page.data, today) }))
      .catch((err: unknown) => live() && setRace({ kind: 'error', message: message(err) }));

    return () => controller.abort();
  }, [today]);

  return <TodayPage now={now} today={today} plan={plan} activity={activity} race={race} />;
}
