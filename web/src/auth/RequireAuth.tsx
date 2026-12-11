// RequireAuth: layout route that guards every private page (issue #306).
// With Clerk: waits for Clerk to load, sends signed-out users to /entrar
// (remembering where they were going) and checks once that the account
// has access. The backend answers 403 to a Clerk user without an invite,
// and that gets its own screen instead of failing on every page.
// With auth disabled (local development) it renders the page as is.

import { SignOutButton, useAuth } from '@clerk/react';
import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { apiFetch } from '../lib/api/http';
import { useAuthMode } from './AuthMode';
import { signInPath } from './safeRedirect';
import styles from './Auth.module.css';

export function RequireAuth() {
  return useAuthMode() === 'clerk' ? <ClerkGuard /> : <Outlet />;
}

type Access = 'checking' | 'granted' | 'denied';

function ClerkGuard() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const location = useLocation();
  const [access, setAccess] = useState<{ userId: string; state: Access } | null>(null);

  useEffect(() => {
    if (!isSignedIn || !userId) return;
    const controller = new AbortController();
    setAccess({ userId, state: 'checking' });
    apiFetch('/api/v1/me', { signal: controller.signal })
      .then((res) => setAccess({ userId, state: res.status === 403 ? 'denied' : 'granted' }))
      .catch(() => {
        // Network trouble is not a verdict on access: let the page load
        // and show its own error.
        if (!controller.signal.aborted) setAccess({ userId, state: 'granted' });
      });
    return () => controller.abort();
  }, [isSignedIn, userId]);

  if (!isLoaded) {
    return (
      <div className={styles.screen} role="status">
        Cargando sesión…
      </div>
    );
  }
  if (!isSignedIn) {
    const from = location.pathname + location.search + location.hash;
    return <Navigate to={signInPath(from)} replace />;
  }
  if (!access || access.userId !== userId || access.state === 'checking') {
    return (
      <div className={styles.screen} role="status">
        Comprobando acceso…
      </div>
    );
  }
  if (access.state === 'denied') {
    return (
      <div className={styles.screen} role="alert">
        <p>Tu cuenta todavía no tiene acceso a Ghamusinos.</p>
        <p className={styles.hint}>
          El acceso es por invitación. Si ya tienes una, entra con el mismo email al que llegó.
        </p>
        <SignOutButton>
          <button type="button" className={styles.action}>
            Cerrar sesión
          </button>
        </SignOutButton>
      </div>
    );
  }
  return <Outlet />;
}
