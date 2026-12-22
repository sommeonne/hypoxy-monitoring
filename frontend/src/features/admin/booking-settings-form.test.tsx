import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeBookingSettings, stubFetch } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { BookingSettingsForm } from './booking-settings-form';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('BookingSettingsForm', () => {
  it('shows euros and sends cents', async () => {
    const sent = stubFetch(() => makeBookingSettings());
    const user = userEvent.setup();
    renderRoutes([{ path: '/', element: <BookingSettingsForm /> }]);
    const price = await screen.findByLabelText('Price of a session');
    expect(price).toHaveValue('40.00');
    await user.clear(price);
    await user.type(price, '40.50');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(sent[0]).toEqual({
        method: 'PUT',
        path: '/bookings/settings',
        body: { slotMinutes: 60, priceCents: 4050 },
      });
    });
  });

  it.each(['0.99', '1000.01', '40.505', 'free', ''])('refuses the price "%s"', async (value) => {
    const sent = stubFetch(() => makeBookingSettings());
    const user = userEvent.setup();
    renderRoutes([{ path: '/', element: <BookingSettingsForm /> }]);
    const price = await screen.findByLabelText('Price of a session');
    await user.clear(price);
    if (value) await user.type(price, value);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a price from €1.00 to €1000.00')).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });
});
