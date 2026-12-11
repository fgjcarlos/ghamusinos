// RequireAuth guards the private routes (issue #306).

import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthModeContext, type AuthMode } from './AuthMode';
import { RequireAuth } from './RequireAuth';

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, isSignedIn: true, userId: 'user_1' as string | null },
}));
vi.mock('@clerk/react', () => ({
  useAuth: () => clerk.auth,
  SignOutButton: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function SignInProbe() {
  const location = useLocation();
  return <p>entrar {location.search}</p>;
}

function renderAt(path: string, mode: AuthMode = 'clerk') {
  return render(
    <AuthModeContext.Provider value={mode}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/entrar" element={<SignInProbe />} />
          <Route element={<RequireAuth />}>
            <Route path="/carreras/:id" element={<p>página privada</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthModeContext.Provider>,
  );
}

function serveMe(status: number) {
  const spy = vi.fn().mockResolvedValue(new Response('{}', { status }));
  vi.stubGlobal('fetch', spy);
  return spy;
}

describe('RequireAuth', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clerk.auth = { isLoaded: true, isSignedIn: true, userId: 'user_1' };
  });

  it('waits for Clerk to load', () => {
    clerk.auth = { isLoaded: false, isSignedIn: false, userId: null };
    renderAt('/carreras/7');
    expect(screen.getByRole('status')).toHaveTextContent('Cargando sesión');
  });

  it('sends a signed-out user to sign in, remembering the page', () => {
    clerk.auth = { isLoaded: true, isSignedIn: false, userId: null };
    const fetchSpy = serveMe(200);
    renderAt('/carreras/7?vista=plan');
    expect(screen.getByText('entrar ?desde=%2Fcarreras%2F7%3Fvista%3Dplan')).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('renders the page once the account has access', async () => {
    const fetchSpy = serveMe(200);
    renderAt('/carreras/7');
    expect(screen.getByRole('status')).toHaveTextContent('Comprobando acceso');
    expect(await screen.findByText('página privada')).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith('/api/v1/me', expect.any(Object));
  });

  it('explains the invite when the backend refuses the account', async () => {
    serveMe(403);
    renderAt('/carreras/7');
    expect(await screen.findByRole('alert')).toHaveTextContent('todavía no tiene acceso');
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(screen.queryByText('página privada')).not.toBeInTheDocument();
  });

  it('lets the page handle network errors instead of blocking it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    renderAt('/carreras/7');
    expect(await screen.findByText('página privada')).toBeInTheDocument();
  });

  it('does not ask Clerk at all with auth disabled', () => {
    clerk.auth = undefined as never; // useAuth would blow up if called
    renderAt('/carreras/7', 'disabled');
    expect(screen.getByText('página privada')).toBeInTheDocument();
  });
});
