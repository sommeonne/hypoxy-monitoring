import { useEffect } from 'react';
import { useBlocker } from 'react-router';

/**
 * Asks before the user leaves a page with unsaved changes: in-app navigation goes through
 * the returned blocker (show a dialog while `state === 'blocked'`), tab close and reload
 * through the browser's own prompt.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [isDirty]);

  return blocker;
}
