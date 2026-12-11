// BottomNav (issue #369): the phone's main navigation, within thumb reach.
// Four direct destinations for what a runner checks on the go (today, the
// last activities, the calendar, races) plus "Más", a bottom sheet with
// the rest. Shown below 768 px; the top bar carries the same destinations
// on wider screens, so the information architecture does not change.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink as RouterNavLink, useLocation } from 'react-router-dom';
import {
  ACTIVITIES_ICON,
  CALENDAR_ICON,
  LAB_ICON,
  MORE_ICON,
  PERFORMANCE_ICON,
  PLANNED_ICON,
  PROFILE_ICON,
  RACES_ICON,
  REPORTS_ICON,
  TODAY_ICON,
} from './navIcons';
import styles from './BottomNav.module.css';

interface Destination {
  to: string;
  label: string;
  icon: ReactNode;
  /** Also active on nested routes (e.g. /carreras/7). */
  nested?: boolean;
}

const PRIMARY: Destination[] = [
  { to: '/hoy', label: 'Hoy', icon: TODAY_ICON },
  { to: '/actividades', label: 'Actividades', icon: ACTIVITIES_ICON, nested: true },
  { to: '/calendario', label: 'Calendario', icon: CALENDAR_ICON },
  { to: '/carreras', label: 'Carreras', icon: RACES_ICON, nested: true },
];

export const MORE_DESTINATIONS: Destination[] = [
  { to: '/rutas', label: 'Laboratorio', icon: LAB_ICON, nested: true },
  { to: '/entrenos', label: 'Entrenos', icon: PLANNED_ICON },
  { to: '/dashboard', label: 'Rendimiento', icon: PERFORMANCE_ICON },
  { to: '/reportes', label: 'Reportes', icon: REPORTS_ICON, nested: true },
  { to: '/perfil', label: 'Perfil', icon: PROFILE_ICON },
];

// The lab also answers on its legacy /lab paths.
const MORE_PREFIXES = [...MORE_DESTINATIONS.map((d) => d.to), '/lab'];

function itemClass({ isActive }: { isActive: boolean }) {
  return isActive ? `${styles.item} ${styles.active}` : styles.item;
}

export function BottomNav() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const inMore = MORE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // Leaving the page (a link in the sheet, or back/forward) closes it.
  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <nav className={styles.bar} data-testid="bottom-nav" aria-label="Principal (móvil)">
        {PRIMARY.map((d) => (
          <RouterNavLink key={d.to} to={d.to} end={!d.nested} className={itemClass}>
            <span className={styles.icon} aria-hidden="true">
              {d.icon}
            </span>
            <span className={styles.label}>{d.label}</span>
          </RouterNavLink>
        ))}
        <button
          type="button"
          className={inMore || open ? `${styles.item} ${styles.active}` : styles.item}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <span className={styles.icon} aria-hidden="true">
            {MORE_ICON}
          </span>
          <span className={styles.label}>Más</span>
        </button>
      </nav>
      <MoreSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement | null>(null);

  // A modal <dialog> brings focus trapping, Escape and inertness of the
  // page behind for free.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      aria-labelledby="more-sheet-title"
      onClose={onClose}
      onCancel={onClose}
      // A tap on the backdrop (the dialog box itself, outside the panel).
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.panel}>
        <div className={styles.sheetHeader}>
          <h2 id="more-sheet-title" className={styles.sheetTitle}>
            Más
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Cerrar">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <ul className={styles.list}>
          {MORE_DESTINATIONS.map((d) => (
            <li key={d.to}>
              <RouterNavLink
                to={d.to}
                end={!d.nested}
                className={({ isActive }) =>
                  isActive ? `${styles.row} ${styles.rowActive}` : styles.row
                }
                onClick={onClose}
              >
                <span className={styles.icon} aria-hidden="true">
                  {d.icon}
                </span>
                {d.label}
              </RouterNavLink>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
