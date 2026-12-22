import { BookingStatus, UserRole, type UserDto } from '@hypoxy/contracts';
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  jsonResponse,
  makeBooking,
  makeBookingSettings,
  makePatient,
  stubFetch,
} from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { AdminBookingsPage } from './admin-bookings-page';

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-28T08:00:00Z'), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('AdminBookingsPage', () => {
  it('lists all bookings and cancels only the open ones', async () => {
    const doctor = {
      id: 'user-1',
      firstName: 'Olena',
      lastName: 'Kovalenko',
      role: UserRole.Doctor,
    } as UserDto;
    stubFetch((_method, path) => {
      if (path === '/bookings/settings') return makeBookingSettings();
      if (path === '/bookings') {
        return [makeBooking(), makeBooking({ id: 'used', status: BookingStatus.Used })];
      }
      if (path.startsWith('/patients')) return [makePatient()];
      if (path.startsWith('/users')) return [doctor];
      return undefined;
    });
    renderRoutes([{ path: '/', element: <AdminBookingsPage /> }]);
    const table = await screen.findByRole('table', { name: 'Upcoming' });
    expect(await within(table).findByText('Taras Melnyk')).toBeInTheDocument();
    expect(await within(table).findByText('Olena Kovalenko')).toBeInTheDocument();
    expect(within(table).getByText('€40.00')).toBeInTheDocument();
    expect(within(table).getByRole('button', { name: /^Cancel/ })).toBeInTheDocument();
    const past = screen.getByRole('table', { name: 'Past' });
    expect(within(past).queryByRole('button', { name: /^Cancel/ })).not.toBeInTheDocument();
  });

  it('does not call a patient deleted when the names cannot be loaded', async () => {
    stubFetch((_method, path) => {
      if (path === '/bookings/settings') return makeBookingSettings();
      if (path === '/bookings') return [makeBooking()];
      if (path.startsWith('/users')) return [];
      return jsonResponse({ message: 'The service is unavailable.' }, 502);
    });
    renderRoutes([{ path: '/', element: <AdminBookingsPage /> }]);
    const table = await screen.findByRole('table', { name: 'Upcoming' });
    expect(await within(table).findByText('Name not available')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load the patient names');
    expect(screen.queryByText('Deleted patient')).not.toBeInTheDocument();
  });

  it('names a patient deleted only when the current list does not have them', async () => {
    stubFetch((_method, path) => {
      if (path === '/bookings/settings') return makeBookingSettings();
      if (path === '/bookings') return [makeBooking({ status: BookingStatus.Used })];
      return [];
    });
    renderRoutes([{ path: '/', element: <AdminBookingsPage /> }]);
    expect((await screen.findAllByText('Deleted patient'))[0]).toBeInTheDocument();
  });
});
