import { useSyncExternalStore } from 'react';
import { getSession, subscribe, type AuthSession } from '@/lib/auth-store';

/** The signed-in session, kept in step with sign-in, sign-out and other tabs. */
export function useAuth(): AuthSession | null {
  return useSyncExternalStore(subscribe, getSession, getSession);
}

/** For pages behind a role guard: the session is always there. */
export function useRequiredAuth(): AuthSession {
  const session = useAuth();
  if (!session)
    throw new Error('useRequiredAuth needs a signed-in user. Put the page behind RequireAuth.');
  return session;
}
