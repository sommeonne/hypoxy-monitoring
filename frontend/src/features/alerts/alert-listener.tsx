import { UserRole, type SessionDto } from '@hypoxy/contracts';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useLocation } from 'react-router';
import { useRequiredAuth } from '@/hooks/use-auth';
import { useSocketEvent } from '@/hooks/use-realtime';
import { queryKeys } from '@/lib/query-keys';
import { appendAlert, findPatientName } from './alert-cache';
import { AlertToast } from './alert-toast';

const ALERT_TOAST_MS = 12_000;

/**
 * Listens to live events for the whole app: keeps cached sessions in step, and shows a
 * toast for each critical alert to the doctor, unless that session is already on screen.
 */
export function AlertListener() {
  const { user } = useRequiredAuth();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();

  useSocketEvent('alert:new', (alert) => {
    appendAlert(queryClient, alert);
    if (user.role !== UserRole.Doctor) return;
    if (pathname === `/sessions/${alert.sessionId}`) return;
    const patientName = findPatientName(queryClient, alert.patientId);
    toast.custom(
      (t) => (
        <AlertToast
          alert={alert}
          patientName={patientName}
          visible={t.visible}
          onDismiss={() => {
            toast.dismiss(t.id);
          }}
        />
      ),
      { id: alert.id, duration: ALERT_TOAST_MS },
    );
  });

  useSocketEvent('session:updated', (session: SessionDto) => {
    queryClient.setQueryData(queryKeys.session(session.id), session);
    void queryClient.invalidateQueries({ queryKey: queryKeys.activeSessions });
    void queryClient.invalidateQueries({ queryKey: queryKeys.patientSessions(session.patientId) });
  });

  return null;
}
