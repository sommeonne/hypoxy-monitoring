import { Calendar03Icon } from '@hugeicons/core-free-icons';
import { Page, PageHeader } from '@/components/common/page';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { pluralize } from '@/lib/format';
import { SessionsTable } from '@/features/sessions/sessions-table';
import { UnlinkedAccount } from './unlinked-account';
import { useMyCare } from './use-my-patient';

export function MySessionsPage() {
  const { patientId, sessions } = useMyCare();

  return (
    <Page>
      <PageHeader
        title="My sessions"
        description={
          sessions.data
            ? pluralize(sessions.data.length, 'session')
            : 'Every session with its readings and conclusion'
        }
      />
      {!patientId ? (
        <UnlinkedAccount />
      ) : sessions.isPending ? (
        <ListSkeleton />
      ) : sessions.isError ? (
        <ErrorState
          error={sessions.error}
          title="Could not load your sessions"
          onRetry={() => void sessions.refetch()}
        />
      ) : sessions.data.length === 0 ? (
        <EmptyState
          icon={Calendar03Icon}
          title="No sessions yet"
          description="Your doctor starts sessions at the clinic. They appear here with your readings and results."
        />
      ) : (
        <SessionsTable sessions={sessions.data} hrefFor={(s) => `/me/sessions/${s.id}`} />
      )}
    </Page>
  );
}
