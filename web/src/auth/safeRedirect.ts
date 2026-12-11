/**
 * Path to return to after signing in, taken from the `desde` query param.
 * Only same-origin absolute paths are accepted ("/x", not "//evil.com" or
 * "https://…"), and the auth pages themselves fall back to "/".
 */
export function safeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/';
  if (/^\/(entrar|registro)(\/|$|\?)/.test(raw)) return '/';
  return raw;
}

/** Sign-in URL that brings the user back to `path` afterwards. */
export function signInPath(path: string): string {
  return path === '/' ? '/entrar' : `/entrar?desde=${encodeURIComponent(path)}`;
}
