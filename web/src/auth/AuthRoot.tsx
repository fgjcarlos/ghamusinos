// AuthRoot: decides how the SPA signs in (issue #306).
// Reads GET /api/config once, then:
//   - mode "clerk": mounts ClerkProvider with the server's publishable key
//     and registers Clerk's getToken() as the token source of apiFetch;
//   - mode "disabled" (AUTH_DISABLED on the server, local development
//     only): no login and no Authorization header.
// The key is read at runtime so one binary works in every environment.

import { ClerkProvider, getToken } from '@clerk/react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { setTokenGetter } from '../lib/api/http';
import { fetchAuthConfig, type AuthConfig } from './appConfig';
import { AuthModeContext } from './AuthMode';
import { clerkAppearance } from './clerkAppearance';
import styles from './Auth.module.css';

type State = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; config: AuthConfig };

export function AuthRoot({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    fetchAuthConfig(controller.signal)
      .then((config) => {
        // Registered before the app renders, so no request leaves without it.
        setTokenGetter(config.mode === 'clerk' ? () => getToken() : null);
        setState({ kind: 'ready', config });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: 'error' });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  if (state.kind === 'loading') {
    return (
      <div className={styles.screen} role="status">
        Cargando…
      </div>
    );
  }
  if (state.kind === 'error') {
    return (
      <div className={styles.screen} role="alert">
        <p>No se pudo conectar con el servidor.</p>
        <button type="button" className={styles.action} onClick={retry}>
          Reintentar
        </button>
      </div>
    );
  }

  const { config } = state;
  if (config.mode === 'disabled') {
    return <AuthModeContext.Provider value="disabled">{children}</AuthModeContext.Provider>;
  }
  if (!config.publishableKey) {
    return (
      <div className={styles.screen} role="alert">
        <p>El inicio de sesión no está configurado.</p>
        <p className={styles.hint}>
          Falta <code>CLERK_PUBLISHABLE_KEY</code> en el servidor.
        </p>
      </div>
    );
  }
  return (
    <ClerkProvider
      publishableKey={config.publishableKey}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/entrar"
      signUpUrl="/registro"
      afterSignOutUrl="/entrar"
      appearance={clerkAppearance}
    >
      <AuthModeContext.Provider value="clerk">{children}</AuthModeContext.Provider>
    </ClerkProvider>
  );
}
