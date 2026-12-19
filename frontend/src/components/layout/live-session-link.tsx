import { fullName } from '@hypoxy/contracts';
import { Link } from 'react-router';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { useNow } from '@/hooks/use-now';
import { formatDuration } from '@/lib/format';
import { elapsedSeconds } from '@hypoxy/contracts';
import { usePatientQuery } from '@/features/patients/queries';
import { useActiveSessionQuery } from '@/features/sessions/queries';

/** A sidebar shortcut back to the doctor's live session, with a running timer. */
export function LiveSessionLink() {
  const { data: session } = useActiveSessionQuery();
  const { data: patient } = usePatientQuery(session?.patientId);
  const now = useNow(Boolean(session));
  const { isMobile, setOpenMobile } = useSidebar();

  if (!session) return null;
  const name = patient ? fullName(patient) : 'Live session';

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          tooltip={`Live session: ${name}`}
          className="bg-success-container/60 text-success-container-foreground hover:bg-success-container"
          render={<Link to={`/sessions/${session.id}`} />}
          onClick={() => {
            if (isMobile) setOpenMobile(false);
          }}
        >
          <span className="flex size-4 items-center justify-center">
            <span className="live-dot" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-[11px] font-semibold">Live session</span>
            <span className="truncate text-xs">{name}</span>
          </span>
          <span className="ml-auto text-xs font-semibold tabular-nums">
            {formatDuration(elapsedSeconds(session.startedAt, null, now))}
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
