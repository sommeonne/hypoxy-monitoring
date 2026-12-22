import { act, screen, waitFor } from '@testing-library/react';
import toast from 'react-hot-toast';
import { afterEach, describe, expect, it } from 'vitest';
import { ButtonLink } from '@/components/ui/button-link';
import { clearSession, setAccessToken } from '@/lib/auth-store';
import { makeToken } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { RootLayout } from './root-layout';

const layoutRoutes = [
  { element: <RootLayout />, children: [{ index: true, element: <p>Home</p> }] },
];

afterEach(() => {
  act(() => {
    toast.remove();
  });
  clearSession();
});

describe('RootLayout', () => {
  it('renders toasts inside the router, so a toast can hold a link', async () => {
    renderRoutes(layoutRoutes);
    act(() => {
      toast.custom(<ButtonLink to="/sessions/session-1">Open session</ButtonLink>);
    });
    expect(await screen.findByRole('link', { name: 'Open session' })).toHaveAttribute(
      'href',
      '/sessions/session-1',
    );
  });

  it('closes the toasts of the previous user on sign-out', async () => {
    setAccessToken(makeToken());
    renderRoutes(layoutRoutes);
    act(() => {
      toast('Critical reading');
    });
    expect(await screen.findByText('Critical reading')).toBeInTheDocument();
    act(() => {
      clearSession();
    });
    await waitFor(() => {
      expect(screen.queryByText('Critical reading')).not.toBeInTheDocument();
    });
  });
});
