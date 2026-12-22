import { useEffect, useRef } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { Outlet } from 'react-router';
import { useAuth } from '@/hooks/use-auth';

/**
 * Closes every toast when the signed-in user changes: a sign-out from the menu, a 401, or a
 * sign-out in another tab. Without it, a doctor's alert toast stays on screen for the next user.
 */
function useDismissToastsOnUserChange(): void {
  const userId = useAuth()?.user.sub ?? null;
  const previous = useRef(userId);
  useEffect(() => {
    if (previous.current !== null && previous.current !== userId) toast.remove();
    previous.current = userId;
  }, [userId]);
}

/**
 * The top route. The toaster lives here, inside the router, because some toasts (the
 * critical-alert toast) contain router links, and a link needs the router context.
 */
export function RootLayout() {
  useDismissToastsOnUserChange();
  return (
    <>
      <Outlet />
      <Toaster
        position="bottom-center"
        toastOptions={{
          className:
            '!bg-card !text-card-foreground !text-xs !shadow-lg !ring-1 !ring-border-light',
        }}
      />
    </>
  );
}
