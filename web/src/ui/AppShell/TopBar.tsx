// TopBar. Issue 155.
// Horizontal header that sits above the AppShell outlet.
// Brand on the left, the main sections (the same destinations as the
// mobile bottom nav, #369), sync indicator, account.

import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { NavLink } from './NavLink';
import {
  ACTIVITIES_ICON,
  CALENDAR_ICON,
  LAB_ICON,
  PERFORMANCE_ICON,
  PLANNED_ICON,
  RACES_ICON,
  REPORTS_ICON,
  TODAY_ICON,
} from './navIcons';
import { SyncStatusChip } from './SyncStatusChip';
import styles from './TopBar.module.css';

const BRAND_ICON: ReactNode = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 19 L8 7 L12 14 L16 4 L22 19" />
  </svg>
);

export interface TopBarProps {
  lastSync: Date | null;
  /** Reference clock for SyncStatusChip's relative-time formatter. */
  now?: Date;
  /** Initials shown inside the avatar circle. Empty string renders the dot. */
  avatarInitials?: string;
  /** Account control (e.g. Clerk's user menu); replaces the static avatar. */
  account?: ReactNode;
}

export function TopBar({ lastSync, now, avatarInitials = '', account }: TopBarProps) {
  return (
    <header className={styles.bar} role="banner">
      <Link to="/hoy" className={styles.brand} aria-label="Ghamusinos, ir a Hoy">
        <span className={styles.brandIcon}>{BRAND_ICON}</span>
        <span className={styles.brandName}>Ghamusinos</span>
      </Link>

      <nav className={styles.nav} aria-label="Principal">
        <NavLink to="/hoy" icon={TODAY_ICON}>
          Hoy
        </NavLink>
        <NavLink to="/rutas" icon={LAB_ICON}>
          Laboratorio
        </NavLink>
        <NavLink to="/actividades" icon={ACTIVITIES_ICON} end={false}>
          Actividades
        </NavLink>
        <NavLink to="/entrenos" icon={PLANNED_ICON}>
          Entrenos
        </NavLink>
        <NavLink to="/carreras" icon={RACES_ICON} end={false}>
          Carreras
        </NavLink>
        <NavLink to="/calendario" icon={CALENDAR_ICON}>
          Calendario
        </NavLink>
        <NavLink to="/dashboard" icon={PERFORMANCE_ICON}>
          Rendimiento
        </NavLink>
        <NavLink to="/reportes" icon={REPORTS_ICON} end={false}>
          Reportes
        </NavLink>
      </nav>

      <div className={styles.right}>
        <SyncStatusChip lastSync={lastSync} {...(now !== undefined ? { now } : {})} />
        {account ?? (
          <Link to="/perfil" className={styles.avatarLink} aria-label="Tu perfil">
            <span className={styles.avatar} data-testid="avatar">
              {avatarInitials || ''}
            </span>
          </Link>
        )}
      </div>
    </header>
  );
}
