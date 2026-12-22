import { ROLE_LABELS } from '@hypoxy/contracts';
import { Outlet, useNavigation } from 'react-router';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useRequiredAuth } from '@/hooks/use-auth';
import { AlertListener } from '@/features/alerts/alert-listener';
import { AppSidebar } from './app-sidebar';
import { ThemeToggle } from './theme-toggle';
import { UserNav } from './user-nav';

export function AppShell() {
  const { user } = useRequiredAuth();
  const navigation = useNavigation();

  return (
    <SidebarProvider>
      <AlertListener />
      <AppSidebar />
      <SidebarInset className="h-svh min-w-0 overflow-hidden">
        {navigation.state === 'loading' ? (
          <div
            className="bg-primary/20 fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden"
            role="progressbar"
            aria-label="Loading page"
          >
            <div className="bg-primary h-full w-1/3 animate-[page-progress_1s_ease-in-out_infinite]" />
          </div>
        ) : null}
        <header className="bg-card flex h-[60px] shrink-0 items-center gap-2 border-b border-border-light px-3">
          <SidebarTrigger />
          <div className="font-brand text-sm font-semibold">{ROLE_LABELS[user.role]}</div>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <UserNav />
          </div>
        </header>
        <div
          id="main"
          className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-6"
        >
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
