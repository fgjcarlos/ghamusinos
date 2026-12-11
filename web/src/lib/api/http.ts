/**
 * apiFetch: the single way the SPA talks to /api (issue #306).
 *
 * Every API client goes through it, so no component handles tokens: the
 * auth layer (src/auth) registers how to get the current session token
 * once, and apiFetch adds it as `Authorization: Bearer …` on each request.
 * With Clerk the getter is Clerk's `getToken()`, which waits for Clerk to
 * load and refreshes the short-lived session token when needed. With
 * AUTH_DISABLED on the server there is no getter and no header.
 */

export type TokenGetter = () => Promise<string | null>;

const noToken: TokenGetter = () => Promise.resolve(null);
let tokenGetter: TokenGetter = noToken;

/** Registers how to read the session token; `null` removes it. */
export function setTokenGetter(getter: TokenGetter | null): void {
  tokenGetter = getter ?? noToken;
}

/**
 * fetch() with the current session token, if there is one. The token only
 * goes to this app's own API ("/api/…" paths): a URL anywhere else never
 * carries it, even if a caller passes one by mistake.
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (input.startsWith('/api/')) {
    const token = await tokenGetter();
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
}
