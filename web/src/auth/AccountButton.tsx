// Account control in the top bar (issue #306): Clerk's user menu, with
// profile and sign out. Only rendered when signing in with Clerk.

import { UserButton } from '@clerk/react';
import { clerkAppearance } from './clerkAppearance';

export function AccountButton() {
  return <UserButton appearance={clerkAppearance} />;
}
