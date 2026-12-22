import type { ScheduleDto } from '@hypoxy/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  jsonResponse,
  makeBooking,
  makeBookingSettings,
  makePatient,
  makeSession,
  stubFetch,
} from '@/test/fixtures';
import { queryKeys } from '@/lib/query-keys';
import { createTestQueryClient, renderRoutes } from '@/test/render';
import { SchedulePage } from './schedule-page';

const routes = [
  { path: '/schedule', element: <SchedulePage /> },
  { path: '/sessions/:id', element: <p>Live session</p> },
];
const schedule: ScheduleDto = {
  hours: [{ weekday: 1, from: '09:00', to: '17:00' }],
  blockedDays: ['2027-01-04'],
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-29T07:50:00Z'), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stub(change: (method: string, path: string) => unknown = () => undefined) {
  return stubFetch((method, path) => {
    if (method !== 'GET') return change(method, path);
    if (path === '/bookings/settings') return makeBookingSettings();
    if (path === '/bookings') return [makeBooking()];
    if (path === '/schedule') return schedule;
    if (path.startsWith('/patients')) return [makePatient()];
    if (path === '/sessions/active') return [];
    return undefined;
  });
}

describe('SchedulePage', () => {
  it('starts a session from a booking of a named patient', async () => {
    const sent = stub(() => jsonResponse(makeSession({ id: 'session-9' }), 201));
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, { initialPath: '/schedule' });
    const upcoming = await screen.findByRole('region', { name: 'Upcoming bookings' });
    expect((await within(upcoming).findAllByText('Taras Melnyk'))[0]).toBeInTheDocument();
    const [start] = within(upcoming).getAllByRole('button', { name: 'Start session' });
    if (!start) throw new Error('No start button');
    await user.click(start);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Start session' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/sessions/session-9');
    });
    expect(sent[0]).toMatchObject({ path: '/sessions', body: { bookingId: 'booking-1' } });
  });

  it('loads the patients again for a booking of a patient it does not know', async () => {
    stub();
    const queryClient = createTestQueryClient();
    queryClient.setDefaultOptions({ queries: { retry: false, staleTime: Infinity } });
    queryClient.setQueryData(queryKeys.patients({}), [], { updatedAt: Date.now() - 60_000 });
    renderRoutes(routes, { initialPath: '/schedule', queryClient });
    const upcoming = await screen.findByRole('region', { name: 'Upcoming bookings' });
    expect((await within(upcoming).findAllByText('Taras Melnyk'))[0]).toBeInTheDocument();
    expect(within(upcoming).getAllByRole('button', { name: 'Start session' })[0]).toBeEnabled();
  });

  it('refuses hours that end before they start', async () => {
    const sent = stub(() => schedule);
    const user = userEvent.setup();
    renderRoutes(routes, { initialPath: '/schedule' });
    const from = await screen.findByLabelText('Monday from');
    expect(from).toHaveValue('09:00');
    expect(screen.queryByLabelText('Tuesday from')).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText('Monday to'));
    await user.type(screen.getByLabelText('Monday to'), '08:00');
    await user.click(screen.getByRole('button', { name: 'Save hours' }));
    expect(await screen.findByText('The end must be after the start')).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it('saves the working days only', async () => {
    const sent = stub(() => schedule);
    const user = userEvent.setup();
    renderRoutes(routes, { initialPath: '/schedule' });
    await user.click(await screen.findByRole('checkbox', { name: 'Wednesday' }));
    await user.click(screen.getByRole('checkbox', { name: 'Monday' }));
    await user.click(screen.getByRole('button', { name: 'Save hours' }));
    await waitFor(() => {
      expect(sent).toEqual([
        {
          method: 'PUT',
          path: '/schedule/hours',
          body: { hours: [{ weekday: 3, from: '09:00', to: '17:00' }] },
        },
      ]);
    });
  });

  it('shows why a day cannot be blocked, and unblocks one', async () => {
    const sent = stub((method) =>
      method === 'PUT'
        ? jsonResponse({ message: 'This day has bookings. Cancel them before you block it.' }, 409)
        : schedule,
    );
    const user = userEvent.setup();
    renderRoutes(routes, { initialPath: '/schedule' });
    await user.type(await screen.findByLabelText('Day to block'), '2026-12-30');
    await user.click(screen.getByRole('button', { name: 'Block day' }));
    expect(await screen.findByText(/This day has bookings/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unblock Mon 4 Jan' }));
    await waitFor(() => {
      expect(sent.map((request) => `${request.method} ${request.path}`)).toEqual([
        'PUT /schedule/blocked-days/2026-12-30',
        'DELETE /schedule/blocked-days/2027-01-04',
      ]);
    });
  });
});
