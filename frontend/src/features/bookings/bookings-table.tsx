import type { BookingDto, UserRole } from '@hypoxy/contracts';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type ColumnDef } from '@/components/ui/data-table';
import { formatClinicDateTime, formatPrice } from '@/lib/clinic-time';
import { canCancel } from './booking-rules';
import { BookingStatusCell } from './booking-status-badge';

interface PersonColumn {
  id: string;
  header: string;
  name: (booking: BookingDto) => string;
}

interface BookingsTableProps {
  label: string;
  bookings: readonly BookingDto[];
  timeZone: string;
  now: number;
  /** Who looks at the list. It decides until when a booking can be cancelled. */
  role: UserRole;
  /** The other people in a booking, for a reader who sees more than their own. */
  people?: readonly PersonColumn[];
  onCancel: (booking: BookingDto) => void;
  /** More buttons of a row, before Cancel. */
  extraActions?: (booking: BookingDto) => ReactNode;
  emptyMessage: string;
}

export function BookingsTable({
  label,
  bookings,
  timeZone,
  now,
  role,
  people = [],
  onCancel,
  extraActions,
  emptyMessage,
}: BookingsTableProps) {
  const when = (booking: BookingDto): string => formatClinicDateTime(booking.startsAt, timeZone);
  const status = (booking: BookingDto) => (
    <BookingStatusCell booking={booking} now={now} role={role} timeZone={timeZone} />
  );
  const actions = (booking: BookingDto) => (
    <span className="flex flex-wrap justify-end gap-2">
      {extraActions?.(booking)}
      {canCancel(booking, role, now) ? (
        <Button
          variant="outline"
          size="sm"
          aria-label={`Cancel ${when(booking)}`}
          onClick={() => {
            onCancel(booking);
          }}
        >
          Cancel
        </Button>
      ) : null}
    </span>
  );

  const columns: ColumnDef<BookingDto>[] = [
    {
      id: 'when',
      header: 'Time',
      cell: (b) => <span className="font-semibold whitespace-nowrap">{when(b)}</span>,
    },
    ...people.map((column) => ({ id: column.id, header: column.header, cell: column.name })),
    {
      id: 'price',
      header: 'Price',
      cell: (b) => <span className="tabular-nums">{formatPrice(b.priceCents)}</span>,
      hideBelow: 'lg',
    },
    { id: 'status', header: 'Status', cell: status },
    { id: 'actions', header: '', cell: actions, cellClassName: 'text-right' },
  ];

  return (
    <DataTable
      aria-label={label}
      columns={columns}
      data={bookings}
      keyExtractor={(b) => b.id}
      emptyMessage={emptyMessage}
      mobileCard={(b) => (
        <Card size="sm" className="gap-2 px-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold">{when(b)}</span>
            {status(b)}
          </div>
          {people.map((column) => (
            <span key={column.id} className="text-xs">
              {column.name(b)}
            </span>
          ))}
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground text-xs">{formatPrice(b.priceCents)}</span>
            {actions(b)}
          </div>
        </Card>
      )}
    />
  );
}
