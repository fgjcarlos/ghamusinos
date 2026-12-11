/**
 * Path to return to after signing in, taken from the `desde` query param.
 * The value is resolved the way the browser would resolve it, so tricks
 * such as "/\t/evil.com" (the URL parser drops tabs and newlines, leaving
 * "//evil.com") cannot leave the origin. Anything that is not a path on
 * this origin, and the auth pages themselves, fall back to "/".
 */
export function safeRedirectPath(raw: string | null, origin = window.location.origin): string {
  if (!raw || !raw.startsWith('/')) return '/';
  let url: URL;
  try {
    url = new URL(raw, origin);
  } catch {
    return '/';
  }
  if (url.origin !== origin) return '/';
  if (/^\/(entrar|registro)(\/|$)/.test(url.pathname)) return '/';
  return url.pathname + url.search + url.hash;
}

/** Sign-in URL that brings the user back to `path` afterwards. */
export function signInPath(path: string): string {
  return path === '/' ? '/entrar' : `/entrar?desde=${encodeURIComponent(path)}`;
}
