import { Notification03Icon, Pulse02Icon, Shield01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ReactNode } from 'react';
import { BrandMark } from '@/components/layout/brand';
import { cn } from '@/lib/utils';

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

/** The frame of the pages for people who are not signed in: a brand panel and a form. */
export function AuthLayout({
  children,
  wide = false,
}: {
  children: ReactNode;
  /** For longer forms, such as registration. */
  wide?: boolean;
}) {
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
        <div className={cn('w-full space-y-6', wide ? 'max-w-xl' : 'max-w-sm')}>
          <div className="flex items-center gap-2 lg:hidden">
            <BrandMark />
            <span className="font-brand text-base font-bold">Hypoxy Monitor</span>
          </div>
          {children}
          <p className="text-muted-foreground text-center text-[11px]">
            For clinical teams running interval hypoxic training.
          </p>
        </div>
      </main>
    </div>
  );
}

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
      />
    </svg>
  );
}
