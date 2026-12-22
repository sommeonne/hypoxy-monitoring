import { Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import type { ScheduleDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { scheduleApi } from '@/api/bookings';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getErrorMessage } from '@/lib/api-client';
import { formatDay } from '@/lib/clinic-time';
import { queryKeys } from '@/lib/query-keys';

export function BlockedDaysCard({ schedule }: { schedule: ScheduleDto }) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState('');
  const store = (saved: ScheduleDto): void => {
    queryClient.setQueryData(queryKeys.schedule, saved);
  };
  const block = useMutation({
    mutationFn: scheduleApi.blockDay,
    onSuccess: (saved) => {
      store(saved);
      setDate('');
    },
  });
  const unblock = useMutation({ mutationFn: scheduleApi.unblockDay, onSuccess: store });
  const error = block.error ?? unblock.error;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Blocked days</CardTitle>
        <CardDescription>
          Nobody can book on these days. Cancel the bookings of a day before you block it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <form
          noValidate
          className="flex items-start gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            unblock.reset();
            if (date) block.mutate(date);
          }}
        >
          <Input
            type="date"
            aria-label="Day to block"
            value={date}
            error={error ? getErrorMessage(error) : undefined}
            onChange={(event) => {
              setDate(event.target.value);
              block.reset();
            }}
            containerClassName="flex-1"
          />
          <Button type="submit" size="lg" disabled={!date || block.isPending}>
            Block day
          </Button>
        </form>
        {schedule.blockedDays.length === 0 ? (
          <p className="text-muted-foreground text-xs">No blocked days.</p>
        ) : (
          <ul className="divide-border-light divide-y">
            {schedule.blockedDays.map((day) => (
              <li key={day} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <span className="font-semibold">{formatDay(day)}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Unblock ${formatDay(day)}`}
                  disabled={unblock.isPending}
                  onClick={() => {
                    block.reset();
                    unblock.mutate(day);
                  }}
                >
                  <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
