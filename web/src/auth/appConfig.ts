// Public runtime config of the SPA (issue #306), served by GET /api/config
// before there is a session. It says how to sign in: with Clerk (and its
// publishable key) or not at all when the server runs with AUTH_DISABLED.

export type AuthConfig = { mode: 'clerk'; publishableKey: string | null } | { mode: 'disabled' };

export class AppConfigError extends Error {}

export async function fetchAuthConfig(signal?: AbortSignal): Promise<AuthConfig> {
  const response = await fetch('/api/config', signal ? { signal } : {});
  if (!response.ok) throw new AppConfigError(`HTTP ${response.status}`);
  const body: unknown = await response.json();
  const auth = (body as { auth?: { mode?: unknown; clerk_publishable_key?: unknown } } | null)
    ?.auth;
  if (auth?.mode === 'disabled') return { mode: 'disabled' };
  if (auth?.mode === 'clerk') {
    const key = auth.clerk_publishable_key;
    return { mode: 'clerk', publishableKey: typeof key === 'string' && key ? key : null };
  }
  throw new AppConfigError('Respuesta de /api/config no reconocida');
}
