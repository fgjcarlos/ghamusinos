// TodayPage (issue #369): what a runner checks on the go, one thumb away.
// Today's session (or the next one, if today is rest), the last activity
// and the next race. Presentation only: TodayContainer loads the data, and
// each section loads and fails on its own.

import { Link } from 'react-router-dom';
import type { Race } from '../../lib/api/races';
import type { Workout } from '../../lib/api/workout-types';
import { WORKOUT_TYPE_LABELS } from '../workouts/workout-model';
import {
  daysBetween,
  formatKm,
  formatLongDate,
  formatTargetDuration,
  relativeDay,
  type TodayPlan,
} from './todayModel';
import styles from './Today.module.css';

export type Section<T> =
  { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; value: T };

export interface LastActivity {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD, local
  sportType: string;
  distanceM: number | null;
  movingSeconds: number;
  elevationGainM: number | null;
  avgHr: number | null;
}

export interface TodayPageProps {
  now: Date;
  today: string;
  plan: Section<TodayPlan>;
  activity: Section<LastActivity | null>;
  race: Section<Race | null>;
}

const STATUS_LABEL: Record<Workout['status'], string | null> = {
  planned: null,
  completed: 'Hecho',
  skipped: 'Saltado',
  modified: 'Modificado',
};

export function TodayPage({ now, today, plan, activity, race }: TodayPageProps) {
  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Hoy</h1>
        <p className={styles.date}>{formatLongDate(now)}</p>
      </div>

      <section className={styles.section} aria-labelledby="today-plan">
        <h2 id="today-plan" className={styles.sectionTitle}>
          Entreno
        </h2>
        <SectionBody state={plan} what="el entreno de hoy">
          {(value) => <Plan plan={value} today={today} />}
        </SectionBody>
      </section>

      <section className={styles.section} aria-labelledby="today-activity">
        <h2 id="today-activity" className={styles.sectionTitle}>
          Última actividad
        </h2>
        <SectionBody state={activity} what="la última actividad">
          {(value) =>
            value ? (
              <ActivityBlock activity={value} today={today} />
            ) : (
              <p className={styles.empty}>
                Aún no hay actividades. Conecta Strava en <Link to="/perfil">tu perfil</Link>.
              </p>
            )
          }
        </SectionBody>
      </section>

      <section className={styles.section} aria-labelledby="today-race">
        <h2 id="today-race" className={styles.sectionTitle}>
          Próxima carrera
        </h2>
        <SectionBody state={race} what="la próxima carrera">
          {(value) =>
            value ? (
              <RaceBlock race={value} today={today} />
            ) : (
              <p className={styles.empty}>
                Sin carreras a la vista. <Link to="/carreras">Añade un objetivo</Link>.
              </p>
            )
          }
        </SectionBody>
      </section>
    </div>
  );
}

function SectionBody<T>({
  state,
  what,
  children,
}: {
  state: Section<T>;
  what: string;
  children: (value: T) => React.ReactNode;
}) {
  if (state.kind === 'loading') {
    return (
      <p className={styles.muted} role="status">
        Cargando {what}…
      </p>
    );
  }
  if (state.kind === 'error') {
    return (
      <p className={styles.error} role="alert">
        No se pudo cargar {what}. {state.message}
      </p>
    );
  }
  return <>{children(state.value)}</>;
}

function Plan({ plan, today }: { plan: TodayPlan; today: string }) {
  if (plan.today.length > 0) {
    return (
      <div className={styles.stack}>
        {plan.today.map((w) => (
          <Session key={w.id} workout={w} />
        ))}
        <Link to="/calendario" className={styles.more}>
          Ver la semana en el calendario
        </Link>
      </div>
    );
  }
  return (
    <div className={styles.stack}>
      <p className={styles.rest}>Hoy toca descanso.</p>
      {plan.next ? (
        <p className={styles.muted}>
          Próximo: <strong className={styles.strong}>{plan.next.title}</strong>,{' '}
          {relativeDay(plan.next.scheduled_on, today)}.
        </p>
      ) : (
        <p className={styles.muted}>No hay entrenos planificados en las próximas dos semanas.</p>
      )}
      <Link to="/entrenos" className={styles.more}>
        {plan.next ? 'Ver entrenos' : 'Planificar un entreno'}
      </Link>
    </div>
  );
}

function Session({ workout }: { workout: Workout }) {
  const status = STATUS_LABEL[workout.status];
  const facts = [
    !!workout.target_duration_sec && {
      label: 'Duración',
      value: formatTargetDuration(workout.target_duration_sec),
    },
    !!workout.target_distance_m && {
      label: 'Distancia',
      value: formatKm(workout.target_distance_m),
    },
    !!workout.target_elevation_gain_m && {
      label: 'Desnivel +',
      value: `${Math.round(workout.target_elevation_gain_m)} m`,
    },
    workout.target_intensity !== null && {
      label: 'Intensidad',
      value: workout.target_intensity.toUpperCase(),
    },
  ].filter((f): f is { label: string; value: string } => Boolean(f));

  return (
    <article className={styles.session}>
      <p className={styles.kind}>
        {WORKOUT_TYPE_LABELS[workout.workout_type]}
        {status && <span className={styles.status}>{status}</span>}
      </p>
      <h3 className={styles.sessionTitle}>{workout.title}</h3>
      {facts.length > 0 && <Facts facts={facts} />}
      {workout.notes && <p className={styles.notes}>{workout.notes}</p>}
    </article>
  );
}

function ActivityBlock({ activity, today }: { activity: LastActivity; today: string }) {
  const facts = [
    activity.distanceM !== null && { label: 'Distancia', value: formatKm(activity.distanceM) },
    { label: 'Tiempo', value: formatTargetDuration(activity.movingSeconds) },
    activity.elevationGainM !== null && {
      label: 'Desnivel +',
      value: `${Math.round(activity.elevationGainM)} m`,
    },
    activity.avgHr !== null && { label: 'FC media', value: `${activity.avgHr} ppm` },
  ].filter((f): f is { label: string; value: string } => Boolean(f));

  return (
    <Link to={`/actividades/${activity.id}`} className={styles.linkBlock}>
      <span className={styles.kind}>
        {activity.sportType} · {relativeDay(activity.date, today)}
      </span>
      <span className={styles.blockTitle}>{activity.name}</span>
      <Facts facts={facts} />
      <span className={styles.chevron} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}

function RaceBlock({ race, today }: { race: Race; today: string }) {
  const days = daysBetween(today, race.race_date);
  return (
    <Link to={`/carreras/${race.id}`} className={styles.linkBlock}>
      <span className={styles.kind}>
        Prioridad {race.priority} · {relativeDay(race.race_date, today)}
      </span>
      <span className={styles.blockTitle}>{race.name}</span>
      <span className={styles.countdown}>
        {days === 0 ? '¡Es hoy!' : days === 1 ? 'Falta 1 día' : `Faltan ${days} días`}
      </span>
      <Facts
        facts={[
          { label: 'Distancia', value: formatKm(race.distance_m) },
          { label: 'Desnivel +', value: `${Math.round(race.elevation_gain_m)} m` },
        ]}
      />
      <span className={styles.chevron} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </span>
    </Link>
  );
}

function Facts({ facts }: { facts: { label: string; value: string }[] }) {
  return (
    <dl className={styles.facts}>
      {facts.map((f) => (
        <div key={f.label} className={styles.fact}>
          <dt>{f.label}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
