import { useQuery } from '@tanstack/react-query';
import { bookingsApi, scheduleApi } from '@/api/bookings';
import { queryKeys } from '@/lib/query-keys';

export function useBookingSettingsQuery() {
  return useQuery({
    queryKey: queryKeys.bookingSettings,
    queryFn: bookingsApi.settings,
    staleTime: 5 * 60_000,
  });
}

/** Always fresh: other patients book the same times. */
export function useSlotsQuery() {
  return useQuery({ queryKey: queryKeys.bookingSlots, queryFn: bookingsApi.slots, staleTime: 0 });
}

export function useBookingsQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.bookings,
    queryFn: bookingsApi.list,
    enabled,
    refetchInterval: 60_000,
  });
}

export function useScheduleQuery() {
  return useQuery({ queryKey: queryKeys.schedule, queryFn: scheduleApi.get });
}
