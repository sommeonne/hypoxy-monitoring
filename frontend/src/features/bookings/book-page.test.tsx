import type { BookingDto, DaySlotsDto } from '@hypoxy/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makeBooking, makeBookingSettings, stubFetch } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { BookPage } from './book-page';

const slot = (hour: string, available = true, taken = false) => ({
  startsAt: `${hour}:00:00.000Z`,
  endsAt: `${hour}:59:00.000Z`,
  available,
  taken,
});
const days: DaySlotsDto[] = [
  { date: '2026-12-28', slots: [] },
  {
    date: '2026-12-29',
    slots: [slot('2026-12-29T07', false, true), slot('2026-12-29T08'), slot('2026-12-29T09')],
  },
  { date: '2026-12-30', slots: [slot('2026-12-30T07')] },
];

const routes = [
  { path: '/me/bookings/new', element: <BookPage /> },
  { path: '/me/bookings', element: <p>My bookings page</p> },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function stub(
  slots: () => DaySlotsDto[],
  create: () => unknown = () => makeBooking(),
  priceCents: () => number = () => 4000,
  bookings: () => BookingDto[] = () => [],
) {
  return stubFetch((method, path) => {
    if (path === '/bookings/settings') return makeBookingSettings({ priceCents: priceCents() });
    if (path === '/bookings/slots') return slots();
    if (method === 'GET' && path === '/bookings') return bookings();
    if (method === 'POST' && path === '/bookings') return create();
    return undefined;
  });
}

describe('BookPage', () => {
  it('shows the first day with a free time, in clinic time', async () => {
    stub(() => days);
    renderRoutes(routes, { initialPath: '/me/bookings/new' });
    const times = await screen.findByRole('group', { name: 'Times on Tue 29 Dec' });
    expect(within(times).getByRole('button', { name: '09:00, taken' })).toBeDisabled();
    expect(within(times).getByRole('button', { name: '10:00' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Mon 28 Dec.*Day off/ })).toBeDisabled();
    expect(screen.getByText(/Europe\/Kyiv/)).toBeInTheDocument();
  });

  it('books the chosen time and says what it costs', async () => {
    const sent = stub(() => days);
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, { initialPath: '/me/bookings/new' });
    await user.click(await screen.findByRole('button', { name: /Wed 30 Dec/ }));
    expect(screen.getByRole('button', { name: 'Book this time' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '09:00' }));
    const summary = screen.getByRole('region', { name: 'Your booking' });
    expect(summary).toHaveTextContent('Wed 30 Dec, 09:00');
    // The length of the chosen slot, not of the settings.
    expect(summary).toHaveTextContent('59 min');
    expect(summary).toHaveTextContent('€40.00');
    expect(summary).toHaveTextContent('No online payment is needed');
    await user.click(screen.getByRole('button', { name: 'Book this time' }));
    expect(await screen.findByText('My bookings page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/me/bookings');
    expect(sent).toEqual([
      {
        method: 'POST',
        path: '/bookings',
        body: {
          startsAt: '2026-12-30T07:00:00.000Z',
          endsAt: '2026-12-30T07:59:00.000Z',
          priceCents: 4000,
        },
      },
    ]);
  });

  it('reloads the times when somebody else was faster', async () => {
    let current = days;
    stub(
      () => current,
      () => {
        current = days.map((day) => ({
          ...day,
          slots: day.slots.map((s) => ({ ...s, available: false, taken: true })),
        }));
        return jsonResponse({ message: 'This time is already taken. Choose another one.' }, 409);
      },
    );
    const user = userEvent.setup();
    renderRoutes(routes, { initialPath: '/me/bookings/new' });
    await user.click(await screen.findByRole('button', { name: '10:00' }));
    await user.click(screen.getByRole('button', { name: 'Book this time' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already taken');
    expect(await screen.findByText('No free times')).toBeInTheDocument();
  });

  it('shows the new price when it changed, and keeps the chosen time', async () => {
    let price = 4000;
    stub(
      () => days,
      () => {
        price = 6000;
        return jsonResponse({ message: 'The price or the length has changed.' }, 409);
      },
      () => price,
    );
    const user = userEvent.setup();
    renderRoutes(routes, { initialPath: '/me/bookings/new' });
    await user.click(await screen.findByRole('button', { name: '10:00' }));
    await user.click(screen.getByRole('button', { name: 'Book this time' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('has changed');
    const summary = screen.getByRole('region', { name: 'Your booking' });
    await waitFor(() => {
      expect(summary).toHaveTextContent('€60.00');
    });
    expect(summary).toHaveTextContent('Tue 29 Dec, 10:00');
  });

  it('shows the open booking in place of the times, because a patient has one at a time', async () => {
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const endsAt = new Date(Date.now() + 90_000_000).toISOString();
    stub(
      () => days,
      undefined,
      undefined,
      () => [makeBooking({ startsAt, endsAt })],
    );
    renderRoutes(routes, { initialPath: '/me/bookings/new' });
    expect(await screen.findByText('You already have a booking')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Book this time' })).not.toBeInTheDocument();
  });

  it('says when the doctor has no free times', async () => {
    stub(() => [{ date: '2026-12-28', slots: [] }]);
    renderRoutes(routes, { initialPath: '/me/bookings/new' });
    expect(await screen.findByText('No free times')).toBeInTheDocument();
  });
});
