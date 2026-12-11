// AppShell. Issue 155, mobile layout #369.
// Layout wrapper for every private route. Renders TopBar at the top,
// <Outlet /> for the matched child route, and BottomNav at the bottom
// (visible only on narrow viewports, CSS-driven).

import { Outlet } from 'react-router-dom';
import type { ReactNode } from 'react';
import { OfflineBanner } from '../../pwa/OfflineBanner';
import { BottomNav } from './BottomNav';
import { TopBar } from './TopBar';
import styles from './AppShell.module.css';

export interface AppShellProps {
  lastSync: Date | null;
  now?: Date;
  avatarInitials?: string;
  /** Account control shown in the top bar instead of the static avatar. */
  account?: ReactNode;
}

export function AppShell({ lastSync, now, avatarInitials, account }: AppShellProps) {
  return (
    <div className={styles.shell}>
      <TopBar
        lastSync={lastSync}
        {...(now !== undefined ? { now } : {})}
        {...(avatarInitials !== undefined ? { avatarInitials } : {})}
        {...(account !== undefined ? { account } : {})}
      />
      <OfflineBanner />
      <main className={styles.main}>
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
