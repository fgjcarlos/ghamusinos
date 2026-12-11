// AuthRoot chooses the sign-in from GET /api/config (issue #306).

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apiFetch, setTokenGetter } from '../lib/api/http';
import { AuthRoot } from './AuthRoot';
import { useAuthMode } from './AuthMode';

const clerk = vi.hoisted(() => ({
  getToken: vi.fn<() => Promise<string | null>>(),
  providerProps: vi.fn(),
}));
vi.mock('@clerk/react', () => ({
  getToken: clerk.getToken,
  ClerkProvider: ({ children, ...props }: { children: React.ReactNode }) => {
    clerk.providerProps(props);
    return <div data-testid="clerk-provider">{children}</div>;
  },
}));

function Probe() {
  return <p>modo {useAuthMode()}</p>;
}

function renderRoot() {
  return render(
    <MemoryRouter>
      <AuthRoot>
        <Probe />
      </AuthRoot>
    </MemoryRouter>,
  );
}

function serveConfig(...responses: Array<unknown | Error>) {
  const spy = vi.fn();
  for (const r of responses) {
    if (r instanceof Error) spy.mockRejectedValueOnce(r);
    else spy.mockResolvedValueOnce(new Response(JSON.stringify(r)));
  }
  // Any later call (apiFetch in a test) answers an empty body.
  spy.mockImplementation(() => Promise.resolve(new Response('{}')));
  vi.stubGlobal('fetch', spy);
  return spy;
}

describe('AuthRoot', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setTokenGetter(null);
    clerk.getToken.mockReset();
    clerk.providerProps.mockReset();
  });

  it('mounts Clerk with the server key and sends its token on API calls', async () => {
    const fetchSpy = serveConfig({ auth: { mode: 'clerk', clerk_publishable_key: 'pk_test_x' } });
    clerk.getToken.mockResolvedValue('clerk-jwt');
    renderRoot();

    expect(await screen.findByText('modo clerk')).toBeInTheDocument();
    expect(screen.getByTestId('clerk-provider')).toBeInTheDocument();
    expect(clerk.providerProps).toHaveBeenCalledWith(
      expect.objectContaining({ publishableKey: 'pk_test_x', signInUrl: '/entrar' }),
    );

    await apiFetch('/api/v1/me');
    const init = fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1]?.[1] as RequestInit;
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer clerk-jwt');
  });

  it('runs without Clerk nor token when the server has auth disabled', async () => {
    const fetchSpy = serveConfig({ auth: { mode: 'disabled' } });
    renderRoot();

    expect(await screen.findByText('modo disabled')).toBeInTheDocument();
    expect(screen.queryByTestId('clerk-provider')).not.toBeInTheDocument();
    await apiFetch('/api/v1/me');
    const init = fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1]?.[1] as RequestInit;
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
    expect(clerk.getToken).not.toHaveBeenCalled();
  });

  it('explains a missing publishable key instead of rendering the app', async () => {
    serveConfig({ auth: { mode: 'clerk' } });
    renderRoot();

    expect(await screen.findByRole('alert')).toHaveTextContent('CLERK_PUBLISHABLE_KEY');
    expect(screen.queryByText(/modo/)).not.toBeInTheDocument();
  });

  it('says it is offline and retries by itself when the network returns', async () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    serveConfig(new TypeError('offline'), { auth: { mode: 'disabled' } });
    renderRoot();

    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
    onLine.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(await screen.findByText('modo disabled')).toBeInTheDocument();
    onLine.mockRestore();
  });

  it('does not retry in a loop while online and the server is down', async () => {
    const fetchSpy = vi.fn().mockRejectedValue(new TypeError('connection refused'));
    vi.stubGlobal('fetch', fetchSpy);
    renderRoot();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('offers a retry when the config cannot be loaded', async () => {
    serveConfig(new TypeError('offline'), { auth: { mode: 'disabled' } });
    renderRoot();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('modo disabled')).toBeInTheDocument();
  });
});
