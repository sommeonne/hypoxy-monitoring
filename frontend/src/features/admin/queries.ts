import { useQuery } from '@tanstack/react-query';
import { specializationsApi, usersApi } from '@/api/users';
import { queryKeys } from '@/lib/query-keys';

export function useStaffQuery() {
  return useQuery({ queryKey: queryKeys.staff(), queryFn: () => usersApi.listStaff() });
}

export function useSpecializationsQuery() {
  return useQuery({
    queryKey: queryKeys.specializations,
    queryFn: specializationsApi.list,
    select: (items) => [...items].sort((a, b) => a.name.localeCompare(b.name)),
    staleTime: 5 * 60_000,
  });
}
