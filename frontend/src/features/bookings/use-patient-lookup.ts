import { fullName, type BookingDto, type PatientDto } from '@hypoxy/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { usePatientsQuery } from '@/features/patients/queries';

/**
 * The patients of a list of bookings. A booking of a patient who is not in the list loads the
 * patients again: the patient can be newer than the list. Only then is a missing one deleted.
 */
export function usePatientLookup(bookings: UseQueryResult<BookingDto[]>) {
  const { data, dataUpdatedAt, isError, isFetching, error, refetch } = usePatientsQuery();
  const byId = useMemo(
    () => new Map<string, PatientDto>((data ?? []).map((patient) => [patient.id, patient])),
    [data],
  );
  const isCurrent = data !== undefined && dataUpdatedAt >= bookings.dataUpdatedAt;
  const hasUnknown = (bookings.data ?? []).some((booking) => !byId.has(booking.patientId));
  const isOld = data !== undefined && !isCurrent && !isError && !isFetching;

  useEffect(() => {
    if (hasUnknown && isOld) void refetch();
  }, [hasUnknown, isOld, refetch]);

  const nameOf = ({ patientId }: BookingDto): string => {
    const patient = byId.get(patientId);
    if (patient) return fullName(patient);
    if (isError) return 'Name not available';
    return isCurrent ? 'Deleted patient' : '…';
  };

  return { byId, nameOf, isError, error, retry: () => void refetch() };
}
