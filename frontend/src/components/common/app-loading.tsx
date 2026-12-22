import { Spinner } from '@/components/ui/spinner';

/** Full-screen spinner while the first page loads. */
export function AppLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center" aria-busy="true">
      <Spinner className="text-primary size-6" />
    </div>
  );
}
