import { Alert02Icon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ROLE_LABELS, RegistrationMode, type DemoAccount, type UserRole } from '@hypoxy/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router';
import { authApi } from '@/api/auth';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ButtonAnchor } from '@/components/ui/button-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { getErrorMessage } from '@/lib/api-client';
import { setAccessToken } from '@/lib/auth-store';
import { queryKeys } from '@/lib/query-keys';
import { AuthLayout, GoogleIcon } from './auth-layout';
import { rememberReturnPath } from './redirect';

const ERROR_MESSAGES: Record<string, string> = {
  google: 'Google sign-in did not finish. Try again.',
  exchange: 'The sign-in link expired or was already used. Sign in again.',
  forbidden: 'This Google account has no access. Ask your clinic administrator to add you.',
  not_registered: 'This Google account has no access. Ask your clinic administrator to add you.',
};

export function LoginPage() {
  useDocumentTitle('Sign in');
  const location = useLocation();
  const [params] = useSearchParams();
  const errorCode = params.get('error');
  const config = useQuery({ queryKey: queryKeys.authConfig, queryFn: authApi.config, retry: 1 });

  const demo = useMutation({
    mutationFn: (role: UserRole) => authApi.demoLogin({ role }),
    onSuccess: ({ accessToken }) => {
      // The sign-in page redirects by itself as soon as the session exists.
      if (!setAccessToken(accessToken))
        throw new Error('The server sent a token the app cannot read.');
    },
  });

  const from: unknown = (location.state as { from?: unknown } | null)?.from;
  const googleEnabled = config.data?.googleEnabled ?? config.isError;
  const demoAccounts: readonly DemoAccount[] = config.data?.demoEnabled
    ? config.data.demoAccounts
    : [];

  return (
    <AuthLayout>
      <Card className="gap-5 py-6">
        <CardHeader className="px-6">
          <CardTitle className="text-lg">Sign in</CardTitle>
          <CardDescription>
            {config.isPending || googleEnabled
              ? 'Use the Google account your clinic registered.'
              : 'Pick a demo account to look around.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 px-6">
          {errorCode ? (
            <Alert variant="destructive">
              <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} />
              <AlertTitle>Could not sign you in</AlertTitle>
              <AlertDescription>
                {ERROR_MESSAGES[errorCode] ?? ERROR_MESSAGES.google}
              </AlertDescription>
            </Alert>
          ) : null}

          {config.isPending ? (
            <Skeleton className="h-10 w-full" />
          ) : googleEnabled ? (
            <ButtonAnchor
              variant="outline"
              className="w-full"
              href={authApi.googleSignInUrl}
              onClick={() => {
                rememberReturnPath(typeof from === 'string' ? from : null);
              }}
            >
              <GoogleIcon />
              Continue with Google
            </ButtonAnchor>
          ) : demoAccounts.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              Google sign-in is not set up on this server.
            </p>
          ) : null}

          {demoAccounts.length > 0 ? (
            <div className="space-y-3">
              <div className="text-muted-foreground flex items-center gap-3 text-[11px] font-semibold">
                <span className="bg-border-light h-px flex-1" />
                {googleEnabled ? 'or explore the demo' : 'demo accounts'}
                <span className="bg-border-light h-px flex-1" />
              </div>
              <ul className="space-y-2">
                {demoAccounts.map((account) => {
                  const pending = demo.isPending && demo.variables === account.role;
                  return (
                    <li key={account.role}>
                      <button
                        type="button"
                        disabled={demo.isPending}
                        onClick={() => {
                          demo.mutate(account.role);
                        }}
                        className="ring-border-light hover:ring-primary hover:bg-state-primary-hover focus-visible:ring-ring group flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left ring-1 transition outline-none focus-visible:ring-2 disabled:cursor-wait disabled:opacity-60"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 text-xs font-semibold">
                            {account.name}
                            <span className="text-primary text-[11px]">
                              {ROLE_LABELS[account.role]}
                            </span>
                          </span>
                          <span className="text-muted-foreground block truncate text-[11px]">
                            {account.description}
                          </span>
                        </span>
                        {pending ? (
                          <Spinner className="text-primary" />
                        ) : (
                          <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            strokeWidth={2}
                            className="text-muted-foreground group-hover:text-primary size-4"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {demo.isError ? (
                <p role="alert" className="text-destructive text-xs">
                  {getErrorMessage(demo.error)}
                </p>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
      {config.data && config.data.registration !== RegistrationMode.Closed ? (
        <p className="text-muted-foreground text-center text-xs">
          New patient?{' '}
          <Link to="/register" className="text-primary font-semibold hover:underline">
            Create an account
          </Link>
        </p>
      ) : null}
    </AuthLayout>
  );
}
