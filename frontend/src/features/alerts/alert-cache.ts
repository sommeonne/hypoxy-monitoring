import { fullName, type AlertDto, type PatientDto } from '@hypoxy/contracts';
import type { QueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';

export function findPatientName(queryClient: QueryClient, patientId: string): string {
  const single = queryClient.getQueryData<PatientDto>(queryKeys.patient(patientId));
  if (single) return fullName(single);
  for (const [, list] of queryClient.getQueriesData<PatientDto[]>({
    queryKey: queryKeys.patientsAll,
  })) {
    const match = list?.find((patient) => patient.id === patientId);
    if (match) return fullName(match);
  }
  return 'Patient';
}

/** Adds an alert to the cached alert list of its session, once. */
export function appendAlert(queryClient: QueryClient, alert: AlertDto): void {
  queryClient.setQueryData<AlertDto[]>(queryKeys.sessionAlerts(alert.sessionId), (current) => {
    if (!current) return current;
    if (current.some((existing) => existing.id === alert.id)) return current;
    return [...current, alert];
  });
}
