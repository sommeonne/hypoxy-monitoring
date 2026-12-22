import { BookingStatus, UserRole, type BookingDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { bookingsApi } from '@/api/bookings';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { getErrorMessage } from '@/lib/api-client';
import { formatClinicDateTime, formatPrice } from '@/lib/clinic-time';
import { queryKeys } from '@/lib/query-keys';
import { refundOnCancel } from './booking-rules';
import { useBookingsQuery } from './queries';

function refundText(booking: BookingDto, role: UserRole): string | null {
  const isRefunded = refundOnCancel(booking, role, Date.now());
  if (isRefunded === null) return null;
  if (!isRefunded) return 'It is less than 24 hours before the visit, so there is no refund.';
  const amount = formatPrice(booking.priceCents);
  return role === UserRole.Patient
    ? `You get a full refund of ${amount}.`
    : `The patient gets a full refund of ${amount}.`;
}

/** Open while `booking` is set. */
export function CancelBookingDialog({
  booking: chosen,
  timeZone,
  role,
  onClose,
}: {
  booking: BookingDto | null;
  timeZone: string;
  role: UserRole;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  // The patient can pay in another tab while this is open, and that changes the refund.
  const { data: bookings } = useBookingsQuery();
  const booking = chosen && (bookings?.find(({ id }) => id === chosen.id) ?? chosen);
  const cancel = useMutation({
    mutationFn: ({ id, status }: BookingDto) =>
      // Only a held booking can change what its cancellation costs: the patient pays.
      bookingsApi.cancel(id, status === BookingStatus.Held ? { status } : undefined),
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

  const refundNote = booking ? refundText(booking, role) : null;

  return (
    <ConfirmDialog
      open={booking !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Cancel this booking?"
      description={
        booking ? (
          <>
            {`${formatClinicDateTime(booking.startsAt, timeZone)}. The time becomes free for other patients.`}
            {refundNote ? (
              <span className="mt-2 block font-semibold" data-testid="cancel-refund-note">
                {refundNote}
              </span>
            ) : null}
          </>
        ) : (
          ''
        )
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
