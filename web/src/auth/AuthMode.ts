// Which sign-in the app is running with. Set once by AuthRoot; read by the
// route guard and the account button, which only call Clerk hooks when the
// mode is 'clerk' (Clerk hooks throw outside ClerkProvider).

import { createContext, useContext } from 'react';

export type AuthMode = 'clerk' | 'disabled';

export const AuthModeContext = createContext<AuthMode | null>(null);

export function useAuthMode(): AuthMode {
  const mode = useContext(AuthModeContext);
  if (mode === null) throw new Error('useAuthMode must be used inside <AuthRoot>');
  return mode;
}
