import {
  Alert02Icon,
  ArrowRight01Icon,
  Notification03Icon,
  Pulse02Icon,
  Shield01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ROLE_LABELS, type DemoAccount, type UserRole } from '@hypoxy/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocation, useSearchParams } from 'react-router';
import { authApi } from '@/api/auth';
import { BrandMark } from '@/components/layout/brand';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ButtonAnchor } from '@/components/ui/button-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { getErrorMessage } from '@/lib/api-client';
import { setAccessToken } from '@/lib/auth-store';
import { queryKeys } from '@/lib/query-keys';
import { rememberReturnPath } from './redirect';

const FEATURES = [
  {
    icon: Pulse02Icon,
    title: 'Live vitals',
    text: 'SpO₂, heart rate, breathing and tidal volume, second by second.',
  },
  {
    icon: Notification03Icon,
    title: 'Instant alerts',
    text: 'Critical readings reach the doctor the moment they happen.',
  },
  {
    icon: Shield01Icon,
    title: 'A cabinet for patients',
    text: 'Patients see their own sessions, results and doctor.',
  },
] as const;

const ERROR_MESSAGES: Record<string, string> = {
  google: 'Google sign-in did not finish. Try again.',
  exchange: 'The sign-in link expired or was already used. Sign in again.',
  forbidden: 'This Google account has no access. Ask your clinic administrator to add you.',
  not_registered: 'This Google account has no access. Ask your clinic administrator to add you.',
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}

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
    <div className="bg-background grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <aside className="bg-primary text-primary-foreground relative hidden overflow-hidden p-10 lg:flex lg:flex-col">
        <div className="flex items-center gap-3">
          <span className="bg-primary-foreground/15 rounded-[11px] p-1">
            <BrandMark className="[&_rect]:fill-transparent" />
          </span>
          <span className="font-brand text-lg font-bold">Hypoxy Monitor</span>
        </div>
        <div className="my-auto max-w-md space-y-8">
          <div className="space-y-3">
            <h1 className="font-brand text-3xl leading-tight font-bold">
              Hypoxytherapy sessions you can see in real time.
            </h1>
            <p className="text-primary-foreground/80 text-sm leading-6">
              Run interval hypoxic training with live vital signs, automatic alerts and a clear
              conclusion after every session.
            </p>
          </div>
          <ul className="space-y-4">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex gap-3">
                <span className="bg-primary-foreground/15 flex size-9 shrink-0 items-center justify-center rounded-md">
                  <HugeiconsIcon icon={feature.icon} strokeWidth={1.8} className="size-5" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{feature.title}</span>
                  <span className="text-primary-foreground/75 block text-xs leading-5">
                    {feature.text}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <svg
          viewBox="0 0 600 120"
          aria-hidden
          className="text-primary-foreground/15 absolute inset-x-0 bottom-10 w-full"
        >
          <path
            d="M0 70h120l18-40 30 80 24-60 16 30h80l18-40 30 80 24-60 16 30h80l18-40 30 80 24-60 16 30h56"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </aside>

      <main className="flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex items-center gap-2 lg:hidden">
            <BrandMark />
            <span className="font-brand text-base font-bold">Hypoxy Monitor</span>
          </div>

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
          <p className="text-muted-foreground text-center text-[11px]">
            For clinical teams running interval hypoxic training.
          </p>
        </div>
      </main>
    </div>
  );
}
