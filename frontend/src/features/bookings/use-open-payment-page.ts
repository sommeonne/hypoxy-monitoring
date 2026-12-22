import type { BookingDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { bookingsApi } from '@/api/bookings';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

/** Leaves the app for the provider's payment page. */
export function useOpenPaymentPage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: Pick<BookingDto, 'id'>) => {
      const { url } = await bookingsApi.paymentPage(id);
      window.location.assign(url);
    },
    onError: async (error) => {
      toast.error(getErrorMessage(error));
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
    },
  });
}
