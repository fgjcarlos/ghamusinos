import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppConfigError, fetchAuthConfig } from './appConfig';

function serve(body: unknown, status = 200) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}

describe('fetchAuthConfig', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the Clerk mode and its publishable key', async () => {
    serve({ auth: { mode: 'clerk', clerk_publishable_key: 'pk_test_abc' } });
    await expect(fetchAuthConfig()).resolves.toEqual({
      mode: 'clerk',
      publishableKey: 'pk_test_abc',
    });
  });

  it('reports a Clerk mode without key as a null key', async () => {
    serve({ auth: { mode: 'clerk' } });
    await expect(fetchAuthConfig()).resolves.toEqual({ mode: 'clerk', publishableKey: null });
  });

  it('reads the disabled mode', async () => {
    serve({ auth: { mode: 'disabled' } });
    await expect(fetchAuthConfig()).resolves.toEqual({ mode: 'disabled' });
  });

  it('rejects an unknown body or a failed response', async () => {
    serve({ auth: { mode: 'magic' } });
    await expect(fetchAuthConfig()).rejects.toBeInstanceOf(AppConfigError);
    serve({}, 503);
    await expect(fetchAuthConfig()).rejects.toBeInstanceOf(AppConfigError);
  });
});
