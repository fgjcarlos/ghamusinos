// /entrar and /registro (issue #306): Clerk's sign-in and sign-up
// components under the app's brand. With auth disabled there is nothing
// to sign in to, so both go home.

import { SignIn, SignUp, useAuth } from '@clerk/react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuthMode } from './AuthMode';
import { safeRedirectPath } from './safeRedirect';
import styles from './Auth.module.css';

export function SignInPage() {
  const [params] = useSearchParams();
  if (useAuthMode() !== 'clerk') return <Navigate to="/" replace />;
  const target = safeRedirectPath(params.get('desde'));
  return (
    <AuthLayout>
      <SignedInRedirect to={target}>
        <SignIn
          routing="path"
          path="/entrar"
          signUpUrl="/registro"
          forceRedirectUrl={target}
          signUpForceRedirectUrl={target}
        />
      </SignedInRedirect>
    </AuthLayout>
  );
}

export function SignUpPage() {
  if (useAuthMode() !== 'clerk') return <Navigate to="/" replace />;
  return (
    <AuthLayout>
      <SignedInRedirect to="/">
        <SignUp routing="path" path="/registro" signInUrl="/entrar" forceRedirectUrl="/" />
      </SignedInRedirect>
    </AuthLayout>
  );
}

function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.screen}>
      <div>
        <div className={styles.brand}>Ghamusinos</div>
        <p className={styles.tagline}>Tu laboratorio de trail running</p>
      </div>
      {children}
    </main>
  );
}

/** An already signed-in user who lands on /entrar goes on to the app. */
function SignedInRedirect({ to, children }: { to: string; children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) return <Navigate to={to} replace />;
  return <>{children}</>;
}
