import type { BookingDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { bookingsApi } from '@/api/bookings';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { getErrorMessage } from '@/lib/api-client';
import { formatClinicDateTime } from '@/lib/clinic-time';
import { queryKeys } from '@/lib/query-keys';

/** Open while `booking` is set. */
export function CancelBookingDialog({
  booking,
  timeZone,
  onClose,
}: {
  booking: BookingDto | null;
  timeZone: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: (target: BookingDto) => bookingsApi.cancel(target.id),
    onSuccess: () => {
      toast.success('Booking cancelled');
    },
    onError: (error) => toast.error(getErrorMessage(error)),
    // Also after an error: the list was old, or the booking would still be open.
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      onClose();
    },
  });

  return (
    <ConfirmDialog
      open={booking !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Cancel this booking?"
      description={
        booking
          ? `${formatClinicDateTime(booking.startsAt, timeZone)}. The time becomes free for other patients.`
          : ''
      }
      confirmLabel="Cancel booking"
      cancelLabel="Keep it"
      destructive
      pending={cancel.isPending}
      onConfirm={() => {
        if (booking) cancel.mutate(booking);
      }}
    />
  );
}
