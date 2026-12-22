import { BookingStatus, PaymentStatus, type BookingDto } from '@hypoxy/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { bookingsApi } from '@/api/bookings';
import { Page, PageHeader } from '@/components/common/page';
import { ErrorState } from '@/components/common/states';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button-link';
import { Spinner } from '@/components/ui/spinner';
import { queryKeys } from '@/lib/query-keys';

const POLL_MS = 2_000;
const GIVE_UP_MS = 30_000;

type Outcome = 'waiting' | 'confirmed' | 'late' | 'unpaid';

/** From the booking on the server, never from the address: anybody can open this address. */
function outcomeOf({ status, paymentStatus }: BookingDto): Outcome {
  if (status === BookingStatus.Confirmed || status === BookingStatus.Used) return 'confirmed';
  if (status === BookingStatus.Held) return 'waiting';
  // The booking is over, but the provider has not said yet whether the patient paid.
  if (paymentStatus === PaymentStatus.Open) return 'waiting';
  return paymentStatus === PaymentStatus.Expired ? 'unpaid' : 'late';
}

const TEXTS = {
  confirmed: {
    title: 'Payment received',
    text: 'Your booking is confirmed.',
    variant: 'default',
  },
  late: {
    title: 'You get your money back',
    text: 'This booking was over before the payment was complete. You get a full refund.',
    variant: 'warning',
  },
  unpaid: {
    title: 'The booking is not paid',
    text: 'The time was given back, and no money was taken. You can book again.',
    variant: 'warning',
  },
  slow: {
    title: 'We are still waiting for the payment provider',
    text: 'You can close this page. "My bookings" shows the result.',
    variant: 'warning',
  },
} as const;

/** Where the payment page sends the patient. The webhook can come later than the patient. */
export function PaymentReturnPage() {
  const { bookingId = '' } = useParams();
  const queryClient = useQueryClient();
  const [isSlow, setIsSlow] = useState(false);

  // Ask the provider once. When that fails, the webhook still brings the result.
  const asked = useQuery({
    queryKey: queryKeys.paymentReturn(bookingId),
    queryFn: async () => {
      await bookingsApi.refreshPayment(bookingId).catch(() => null);
      return true;
    },
    staleTime: Infinity,
  });
  const bookings = useQuery({
    queryKey: queryKeys.bookings,
    queryFn: bookingsApi.list,
    enabled: asked.isSuccess,
    staleTime: 0,
    refetchInterval: ({ state }) => {
      const booking = state.data?.find(({ id }) => id === bookingId);
      // "Not paid" can still change: a payment in the last second arrives after it.
      const isFinal = booking && ['confirmed', 'late'].includes(outcomeOf(booking));
      return booking && !isFinal && !isSlow ? POLL_MS : false;
    },
  });
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsSlow(true);
    }, GIVE_UP_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  const content = () => {
    if (bookings.isError) {
      return (
        <ErrorState
          error={bookings.error}
          title="Could not load your booking"
          onRetry={() => {
            void queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
          }}
        />
      );
    }
    const booking = bookings.data?.find(({ id }) => id === bookingId);
    if (bookings.isSuccess && !booking && !bookings.isFetching) {
      return (
        <Alert variant="warning">
          <AlertTitle>This booking does not exist</AlertTitle>
        </Alert>
      );
    }
    const outcome = booking ? outcomeOf(booking) : 'waiting';
    if (outcome === 'waiting' && !isSlow) {
      return (
        <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
          <Spinner />
          Checking your payment
        </p>
      );
    }
    const { title, text, variant } = TEXTS[outcome === 'waiting' ? 'slow' : outcome];
    return (
      <Alert variant={variant} role="status">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription>{text}</AlertDescription>
      </Alert>
    );
  };

  return (
    <Page>
      <PageHeader title="Payment" />
      <div className="max-w-xl space-y-4" data-testid="payment-return-status">
        {content()}
        <ButtonLink to="/me/bookings" variant="outline">
          My bookings
        </ButtonLink>
      </div>
    </Page>
  );
}
