import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { HOME_BY_ROLE } from '@/components/layout/nav-config';
import { Spinner } from '@/components/ui/spinner';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { ApiError } from '@/lib/api-client';
import { getSession, setAccessToken } from '@/lib/auth-store';
import { exchangeOnce } from './exchange';
import { takeReturnPath } from './redirect';

export function AuthCallbackPage() {
  useDocumentTitle('Signing in');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const code = params.get('code');

  useEffect(() => {
    if (!code) {
      void navigate('/login?error=google', { replace: true });
      return;
    }
    let cancelled = false;
    exchangeOnce(code)
      .then(({ accessToken }) => {
        if (cancelled) return;
        const session = setAccessToken(accessToken) ? getSession() : null;
        if (!session) {
          void navigate('/login?error=exchange', { replace: true });
          return;
        }
        void navigate(takeReturnPath() ?? HOME_BY_ROLE[session.user.role], { replace: true });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const reason = error instanceof ApiError && error.status === 403 ? 'forbidden' : 'exchange';
        void navigate(`/login?error=${reason}`, { replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [code, navigate]);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3">
      <Spinner className="text-primary size-6" />
      <p className="text-muted-foreground text-xs">Signing you in…</p>
    </div>
  );
}
