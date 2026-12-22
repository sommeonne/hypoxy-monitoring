import { BookingStatus } from '@hypoxy/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeBooking, makeBookingSettings, stubFetch } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { MyBookingsPage } from './my-bookings-page';

const routes = [{ path: '/me/bookings', element: <MyBookingsPage /> }];

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-28T08:00:00Z'), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('MyBookingsPage', () => {
  it('separates upcoming and past, and names a missed one', async () => {
    stubFetch((_method, path) =>
      path === '/bookings/settings'
        ? makeBookingSettings()
        : [
            makeBooking(),
            makeBooking({
              id: 'old',
              startsAt: '2026-12-20T08:00:00.000Z',
              endsAt: '2026-12-20T09:00:00.000Z',
            }),
          ],
    );
    renderRoutes(routes, { initialPath: '/me/bookings' });
    const upcoming = await screen.findByRole('region', { name: 'Upcoming' });
    expect(within(upcoming).getAllByText('Tue 29 Dec, 10:00')[0]).toBeInTheDocument();
    // One open booking at a time.
    expect(screen.queryByRole('link', { name: 'Book a session' })).not.toBeInTheDocument();
    const past = screen.getByRole('region', { name: 'Past' });
    expect(within(past).getAllByText('Missed')[0]).toBeInTheDocument();
    expect(within(past).queryByRole('button', { name: /Cancel/ })).not.toBeInTheDocument();
  });

  it('asks before it cancels', async () => {
    let status: BookingStatus = BookingStatus.Confirmed;
    const sent = stubFetch((method, path) => {
      if (path === '/bookings/settings') return makeBookingSettings();
      if (method === 'PUT') status = BookingStatus.Cancelled;
      return method === 'PUT' ? makeBooking({ status }) : [makeBooking({ status })];
    });
    const user = userEvent.setup();
    renderRoutes(routes, { initialPath: '/me/bookings' });
    const [cancel] = await screen.findAllByRole('button', { name: 'Cancel Tue 29 Dec, 10:00' });
    if (!cancel) throw new Error('No cancel button');
    await user.click(cancel);
    expect(sent).toHaveLength(0);
    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }));
    await waitFor(() => {
      expect(sent).toEqual([{ method: 'PUT', path: '/bookings/booking-1/cancel', body: {} }]);
    });
    expect((await screen.findAllByText('Cancelled'))[0]).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Book a session' })).toBeInTheDocument();
  });
});
