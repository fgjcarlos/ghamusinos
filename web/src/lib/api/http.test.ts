// apiFetch adds the session token from the registered getter (issue #306).

import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, setTokenGetter } from './http';

function lastHeaders(spy: ReturnType<typeof vi.fn>): Headers {
  const init = spy.mock.calls[spy.mock.calls.length - 1]?.[1] as RequestInit | undefined;
  return new Headers(init?.headers);
}

describe('apiFetch', () => {
  afterEach(() => {
    setTokenGetter(null);
    vi.unstubAllGlobals();
  });

  it('sends the token of the registered getter as a bearer header', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchSpy);
    setTokenGetter(() => Promise.resolve('session-jwt'));

    await apiFetch('/api/v1/me', { headers: { 'Content-Type': 'application/json' } });

    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/me', expect.any(Object));
    const headers = lastHeaders(fetchSpy);
    expect(headers.get('Authorization')).toBe('Bearer session-jwt');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('asks the getter on every request, so a refreshed token is used', async () => {
    const fetchSpy = vi.fn().mockImplementation(() => Promise.resolve(new Response('{}')));
    vi.stubGlobal('fetch', fetchSpy);
    const getter = vi.fn().mockResolvedValueOnce('t1').mockResolvedValueOnce('t2');
    setTokenGetter(getter);

    await apiFetch('/api/a');
    expect(lastHeaders(fetchSpy).get('Authorization')).toBe('Bearer t1');
    await apiFetch('/api/b');
    expect(lastHeaders(fetchSpy).get('Authorization')).toBe('Bearer t2');
  });

  it('sends no Authorization header without a getter or a session', async () => {
    const fetchSpy = vi.fn().mockImplementation(() => Promise.resolve(new Response('{}')));
    vi.stubGlobal('fetch', fetchSpy);

    await apiFetch('/api/a');
    expect(lastHeaders(fetchSpy).has('Authorization')).toBe(false);

    setTokenGetter(() => Promise.resolve(null));
    await apiFetch('/api/b');
    expect(lastHeaders(fetchSpy).has('Authorization')).toBe(false);
  });

  it('never sends the token outside the app API', async () => {
    const fetchSpy = vi.fn().mockImplementation(() => Promise.resolve(new Response('{}')));
    vi.stubGlobal('fetch', fetchSpy);
    setTokenGetter(() => Promise.resolve('session-jwt'));

    for (const url of ['https://evil.example/api/v1/me', '//evil.example/api/', '/strava/x']) {
      await apiFetch(url);
      expect(lastHeaders(fetchSpy).has('Authorization')).toBe(false);
    }
  });

  it('keeps the abort signal and method', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchSpy);
    const controller = new AbortController();

    await apiFetch('/a', { method: 'POST', signal: controller.signal });
    const init = fetchSpy.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.signal).toBe(controller.signal);
  });
});
