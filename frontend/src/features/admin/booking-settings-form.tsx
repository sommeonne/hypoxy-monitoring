import { zodResolver } from '@hookform/resolvers/zod';
import { SLOT_MINUTES, type BookingSettingsDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { bookingsApi } from '@/api/bookings';
import { ErrorState, ListSkeleton } from '@/components/common/states';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { useBookingSettingsQuery } from '@/features/bookings/queries';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import {
  bookingSettingsSchema,
  toBookingSettingsInput,
  toBookingSettingsValues,
  type BookingSettingsOutput,
  type BookingSettingsValues,
} from './booking-settings-schema';

const SLOT_OPTIONS = SLOT_MINUTES.map((minutes) => ({
  value: String(minutes),
  label: `${String(minutes)} min`,
}));

export function BookingSettingsForm() {
  const settings = useBookingSettingsQuery();
  if (settings.isPending) return <ListSkeleton rows={2} />;
  if (settings.isError) {
    return (
      <ErrorState
        error={settings.error}
        title="Could not load the booking settings"
        onRetry={() => void settings.refetch()}
      />
    );
  }
  return <SettingsFields settings={settings.data} />;
}

function SettingsFields({ settings }: { settings: BookingSettingsDto }) {
  const queryClient = useQueryClient();
  const { control, register, handleSubmit, reset, formState } = useForm<
    BookingSettingsValues,
    unknown,
    BookingSettingsOutput
  >({
    resolver: zodResolver(bookingSettingsSchema),
    defaultValues: toBookingSettingsValues(settings),
  });
  const save = useMutation({
    mutationFn: (values: BookingSettingsOutput) =>
      bookingsApi.updateSettings(toBookingSettingsInput(values)),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.bookingSettings, saved);
      reset(toBookingSettingsValues(saved));
      toast.success('Booking settings saved');
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Booking</CardTitle>
        <CardDescription>
          One slot length and one price for all doctors. Bookings that exist already keep their time
          and price.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            void handleSubmit((values) => {
              save.mutate(values);
            })(event);
          }}
        >
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <Controller
              control={control}
              name="slotMinutes"
              render={({ field, fieldState }) => (
                <Select
                  label="Slot length"
                  options={SLOT_OPTIONS}
                  value={field.value}
                  onValueChange={(value) => {
                    if (value !== null) field.onChange(value);
                  }}
                  error={fieldState.error?.message}
                />
              )}
            />
            <Input
              label="Price of a session"
              inputMode="decimal"
              rightSlot={<span className="text-muted-foreground text-xs">€</span>}
              error={formState.errors.price?.message}
              {...register('price')}
            />
          </div>
          {save.isError ? (
            <Alert variant="destructive">
              <AlertDescription>{getErrorMessage(save.error)}</AlertDescription>
            </Alert>
          ) : null}
          <Button type="submit" disabled={!formState.isDirty || save.isPending}>
            {save.isPending ? <Spinner data-icon="inline-start" /> : null}
            Save
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
