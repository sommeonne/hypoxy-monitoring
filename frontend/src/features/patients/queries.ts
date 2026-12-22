import type { PatientFilters } from '@hypoxy/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { groupsApi, patientsApi } from '@/api/patients';
import { queryKeys } from '@/lib/query-keys';

export function usePatientsQuery(filters: PatientFilters = {}) {
  return useQuery({
    queryKey: queryKeys.patients(filters),
    queryFn: () => patientsApi.list(filters),
    placeholderData: keepPreviousData,
  });
}

export function usePatientQuery(patientId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.patient(patientId ?? ''),
    queryFn: () => patientsApi.get(patientId ?? ''),
    enabled: Boolean(patientId),
  });
}

export function useGroupsQuery() {
  return useQuery({
    queryKey: queryKeys.groups,
    queryFn: groupsApi.list,
    select: (groups) => [...groups].sort((a, b) => a.number - b.number),
    staleTime: 5 * 60_000,
  });
}
