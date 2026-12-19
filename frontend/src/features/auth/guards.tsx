import { UserRole } from '@hypoxy/contracts';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { HOME_BY_ROLE } from '@/components/layout/nav-config';
import { useAuth } from '@/hooks/use-auth';
import { useRealtimeConnection } from '@/hooks/use-realtime';
import { safeReturnPath } from './redirect';

/** Sends signed-out visitors to the sign-in page and remembers where they wanted to go. */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const session = useAuth();
  const location = useLocation();
  // Doctors and patients get live updates. Administrators have nothing live to follow.
  useRealtimeConnection(session && session.user.role !== UserRole.Admin ? session.token : null);

  if (!session) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return children ?? <Outlet />;
}

/** Lets only the given roles in. Others go to their own home page. */
export function RequireRole({
  roles,
  children,
}: {
  roles: readonly UserRole[];
  children?: ReactNode;
}) {
  const session = useAuth();
  if (!session) return <Navigate to="/login" replace />;
  if (!roles.includes(session.user.role))
    return <Navigate to={HOME_BY_ROLE[session.user.role]} replace />;
  return children ?? <Outlet />;
}

/** `/` goes to the home page of the signed-in role. */
export function HomeRedirect() {
  const session = useAuth();
  return <Navigate to={session ? HOME_BY_ROLE[session.user.role] : '/login'} replace />;
}

function readFrom(state: unknown): unknown {
  return typeof state === 'object' && state !== null && 'from' in state ? state.from : null;
}

/**
 * The sign-in page for signed-out visitors. As soon as a session exists (demo sign-in, or
 * a sign-in in another tab), it goes to the page the visitor asked for, or home.
 */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const session = useAuth();
  const location = useLocation();
  if (session) {
    const target = safeReturnPath(readFrom(location.state)) ?? HOME_BY_ROLE[session.user.role];
    return <Navigate to={target} replace />;
  }
  return children;
}
