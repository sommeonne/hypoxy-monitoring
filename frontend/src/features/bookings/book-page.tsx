import {
  ArrowLeft01Icon,
  CalendarAdd01Icon,
  CalendarCheckIn01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BookingStatus,
  type BookingSettingsDto,
  type DaySlotsDto,
  type SlotDto,
} from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router';
import { bookingsApi } from '@/api/bookings';
import { InfoList } from '@/components/common/info-list';
import { Page, PageHeader } from '@/components/common/page';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { useNow } from '@/hooks/use-now';
import { getErrorMessage } from '@/lib/api-client';
import { formatClinicDateTime, formatClinicTime, formatDay, formatPrice } from '@/lib/clinic-time';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { splitBookings } from './booking-rules';
import { useBookingSettingsQuery, useBookingsQuery, useSlotsQuery } from './queries';
import { useOpenPaymentPage } from './use-open-payment-page';

const freeCount = (day: DaySlotsDto): number => day.slots.filter((slot) => slot.available).length;

function dayHint(day: DaySlotsDto): string {
  if (day.slots.length === 0) return 'Day off';
  const free = freeCount(day);
  return free === 0 ? 'Full' : `${String(free)} free`;
}

export function BookPage() {
  const slots = useSlotsQuery();
  const settings = useBookingSettingsQuery();
  const bookings = useBookingsQuery();
  const now = useNow(true, 30_000);

  const content = () => {
    if (slots.isPending || settings.isPending || bookings.isPending)
      return <ListSkeleton rows={4} />;
    if (slots.isError || settings.isError || bookings.isError) {
      return (
        <ErrorState
          error={slots.error ?? settings.error ?? bookings.error}
          title="Could not load the free times"
          onRetry={() => {
            void slots.refetch();
            void settings.refetch();
            void bookings.refetch();
          }}
        />
      );
    }
    const [open] = splitBookings(bookings.data, now).upcoming;
    if (open) {
      return (
        <EmptyState
          icon={CalendarCheckIn01Icon}
          title="You already have a booking"
          description={`${formatClinicDateTime(open.startsAt, settings.data.timeZone)}. You can book again after this visit, or when you cancel it.`}
          action={<ButtonLink to="/me/bookings">My bookings</ButtonLink>}
        />
      );
    }
    return <SlotPicker days={slots.data} settings={settings.data} />;
  };

  return (
    <Page>
      <PageHeader
        eyebrow={
          <Link
            to="/me/bookings"
            className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-xs"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-3.5" />
            My bookings
          </Link>
        }
        title="Book a session"
        description={
          settings.data
            ? `Free times of your doctor for the next two weeks, in the clinic’s time zone (${settings.data.timeZone}).`
            : 'Free times of your doctor for the next two weeks.'
        }
      />
      {content()}
    </Page>
  );
}

function SlotPicker({ days, settings }: { days: DaySlotsDto[]; settings: BookingSettingsDto }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const payment = useOpenPaymentPage();
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [chosenStart, setChosenStart] = useState<string | null>(null);

  const book = useMutation({
    mutationFn: (slot: SlotDto) =>
      bookingsApi.create({
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        priceCents: settings.priceCents,
      }),
    onSuccess: async (booking) => {
      if (booking.status === BookingStatus.Held) {
        try {
          await payment.mutateAsync(booking);
          return; // The browser is on its way to the payment page.
        } catch {
          // The time is held, and "My bookings" offers the payment again.
        }
      } else {
        toast.success('Session booked');
      }
      // Leave first: with the new booking in the list, this page shows "You already have a booking".
      await navigate('/me/bookings');
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
    },
    // Another patient can take the time, or the price can change: show what is true now.
    onError: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.bookingSlots }),
        queryClient.invalidateQueries({ queryKey: queryKeys.bookingSettings }),
        queryClient.invalidateQueries({ queryKey: queryKeys.bookings }),
      ]),
  });

  const isLeaving = book.isPending || payment.isSuccess;
  const day =
    days.find((candidate) => candidate.date === chosenDate) ??
    days.find((candidate) => freeCount(candidate) > 0);
  // A time that is gone after a reload is no longer chosen.
  const slot =
    day?.slots.find((candidate) => candidate.startsAt === chosenStart && candidate.available) ??
    null;

  const minutes = slot
    ? (Date.parse(slot.endsAt) - Date.parse(slot.startsAt)) / 60_000
    : settings.slotMinutes;

  const failure = book.isError ? (
    <Alert variant="destructive">
      <AlertDescription>{getErrorMessage(book.error)}</AlertDescription>
    </Alert>
  ) : null;

  if (!day || days.every((candidate) => freeCount(candidate) === 0)) {
    return (
      <div className="space-y-5">
        {failure}
        <EmptyState
          icon={CalendarAdd01Icon}
          title="No free times"
          description="Your doctor has no free times in the next two weeks. Look again later, or write to your doctor."
        />
      </div>
    );
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-3">
      <div className="min-w-0 space-y-5 lg:col-span-2">
        <div role="group" aria-label="Days" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {days.map((candidate) => (
            <button
              key={candidate.date}
              type="button"
              aria-pressed={candidate === day}
              disabled={freeCount(candidate) === 0}
              onClick={() => {
                setChosenDate(candidate.date);
                setChosenStart(null);
                book.reset();
              }}
              className={cn(
                'ring-border flex cursor-pointer flex-col rounded-md px-3 py-2 text-left ring-1 transition-colors',
                'focus-visible:ring-ring outline-none focus-visible:ring-2',
                'disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-70',
                candidate === day
                  ? 'bg-primary text-primary-foreground ring-primary'
                  : 'bg-card enabled:hover:bg-state-primary-hover enabled:hover:ring-primary',
              )}
            >
              <span className="text-xs font-semibold">{formatDay(candidate.date)}</span>
              <span className="text-[11px] opacity-80">{dayHint(candidate)}</span>
            </button>
          ))}
        </div>

        <div
          role="group"
          aria-label={`Times on ${formatDay(day.date)}`}
          className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6"
        >
          {day.slots.map((candidate) => {
            const label = formatClinicTime(candidate.startsAt, settings.timeZone);
            return (
              <button
                key={candidate.startsAt}
                type="button"
                aria-label={candidate.taken ? `${label}, taken` : undefined}
                aria-pressed={candidate === slot}
                disabled={!candidate.available}
                onClick={() => {
                  setChosenDate(day.date);
                  setChosenStart(candidate.startsAt);
                  book.reset();
                }}
                className={cn(
                  'ring-border h-10 cursor-pointer rounded-sm text-xs font-semibold tabular-nums ring-1 transition-colors',
                  'focus-visible:ring-ring outline-none focus-visible:ring-2',
                  'disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed disabled:line-through disabled:opacity-70',
                  candidate === slot
                    ? 'bg-primary text-primary-foreground ring-primary'
                    : 'bg-card enabled:hover:bg-state-primary-hover enabled:hover:text-primary enabled:hover:ring-primary',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <section aria-label="Your booking" className="lg:sticky lg:top-5">
        <Card>
          <CardHeader>
            <CardTitle>Your booking</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <InfoList
              items={[
                {
                  label: 'Time',
                  value: slot
                    ? formatClinicDateTime(slot.startsAt, settings.timeZone)
                    : 'Choose a time',
                },
                { label: 'Length', value: `${String(minutes)} min` },
                { label: 'Price', value: formatPrice(settings.priceCents) },
              ]}
            />
            {settings.onlinePayment ? null : (
              <p className="text-muted-foreground text-xs">
                No online payment is needed. The booking is confirmed at once.
              </p>
            )}
            {failure}
            <Button
              className="w-full"
              data-testid="book-and-pay"
              disabled={!slot || isLeaving}
              onClick={() => {
                if (slot) book.mutate(slot);
              }}
            >
              {isLeaving ? <Spinner data-icon="inline-start" /> : null}
              {settings.onlinePayment ? 'Book and pay' : 'Book this time'}
            </Button>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
