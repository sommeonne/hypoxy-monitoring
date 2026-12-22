import { useQuery } from '@tanstack/react-query';
import { usersApi } from '@/api/users';
import { useRequiredAuth } from '@/hooks/use-auth';
import { queryKeys } from '@/lib/query-keys';
import { usePatientQuery } from '@/features/patients/queries';
import { usePatientSessionsQuery } from '@/features/sessions/queries';

/** The patient record, sessions and doctor of the signed-in patient. */
export function useMyCare() {
  const { user } = useRequiredAuth();
  const patientId = user.patientId;
  const patient = usePatientQuery(patientId);
  const sessions = usePatientSessionsQuery(patientId);
  const doctorId = patient.data?.doctorId;
  const doctor = useQuery({
    queryKey: queryKeys.doctorProfile(doctorId ?? ''),
    queryFn: () => usersApi.doctorProfile(doctorId ?? ''),
    enabled: Boolean(doctorId),
    staleTime: 10 * 60_000,
  });
  return { user, patientId, patient, sessions, doctor };
}
