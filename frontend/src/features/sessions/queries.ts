import { SessionStatus, type SessionDto } from '@hypoxy/contracts';
import { useQuery } from '@tanstack/react-query';
import { alertsApi, measurementsApi, sessionsApi } from '@/api/sessions';
import { queryKeys } from '@/lib/query-keys';

/** The doctor's live session, or null. A doctor runs one session at a time. */
export function useActiveSessionQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.activeSessions,
    queryFn: sessionsApi.active,
    enabled,
    select: (sessions: SessionDto[]) =>
      sessions.find((session) => session.status === SessionStatus.Active) ?? null,
    refetchInterval: 60_000,
  });
}

export function useSessionQuery(sessionId: string) {
  return useQuery({
    queryKey: queryKeys.session(sessionId),
    queryFn: () => sessionsApi.get(sessionId),
    // A safety net next to the live events: a planned session ends on the server.
    refetchInterval: (query) =>
      query.state.data?.status === SessionStatus.Active ? 15_000 : false,
  });
}

/** Sessions of a patient, newest first. */
export function usePatientSessionsQuery(patientId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.patientSessions(patientId ?? ''),
    queryFn: () => sessionsApi.forPatient(patientId ?? ''),
    enabled: Boolean(patientId),
    select: (sessions: SessionDto[]) =>
      [...sessions].sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      ),
  });
}

export function useMeasurementsQuery(sessionId: string) {
  return useQuery({
    queryKey: queryKeys.measurements(sessionId),
    queryFn: () => measurementsApi.forSession(sessionId),
  });
}

export function useSessionAlertsQuery(sessionId: string) {
  return useQuery({
    queryKey: queryKeys.sessionAlerts(sessionId),
    queryFn: () => alertsApi.forSession(sessionId),
  });
}
