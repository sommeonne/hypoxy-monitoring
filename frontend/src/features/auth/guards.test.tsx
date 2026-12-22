import { UserRole } from '@hypoxy/contracts';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { setAccessToken } from '@/lib/auth-store';
import { makeToken } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { HomeRedirect, RedirectIfSignedIn, RequireAuth, RequireRole } from './guards';

const routes = [
  {
    path: '/login',
    element: (
      <RedirectIfSignedIn>
        <p>Sign-in page</p>
      </RedirectIfSignedIn>
    ),
  },
  {
    element: <RequireAuth />,
    children: [
      { index: true, element: <HomeRedirect /> },
      {
        path: 'patients',
        element: <RequireRole roles={[UserRole.Doctor]} />,
        children: [{ index: true, element: <p>Doctor patients</p> }],
      },
      {
        path: 'me',
        element: <RequireRole roles={[UserRole.Patient]} />,
        children: [{ index: true, element: <p>Patient cabinet</p> }],
      },
      {
        path: 'admin/staff',
        element: <RequireRole roles={[UserRole.Admin]} />,
        children: [{ index: true, element: <p>Staff</p> }],
      },
    ],
  },
];

describe('route guards', () => {
  it('sends signed-out visitors to the sign-in page and remembers the page', () => {
    const { router } = renderRoutes(routes, { initialPath: '/patients' });
    expect(screen.getByText('Sign-in page')).toBeInTheDocument();
    expect(router.state.location.state).toEqual({ from: '/patients' });
  });

  it('sends each role to its own home page', () => {
    setAccessToken(makeToken({ role: UserRole.Patient, patientId: 'p-1' }));
    renderRoutes(routes, { initialPath: '/' });
    expect(screen.getByText('Patient cabinet')).toBeInTheDocument();
  });

  it('keeps a patient out of doctor pages', () => {
    setAccessToken(makeToken({ role: UserRole.Patient, patientId: 'p-1' }));
    const { router } = renderRoutes(routes, { initialPath: '/patients' });
    expect(screen.getByText('Patient cabinet')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/me');
  });

  it('keeps a doctor out of admin pages', () => {
    setAccessToken(makeToken({ role: UserRole.Doctor }));
    renderRoutes(routes, { initialPath: '/admin/staff' });
    expect(screen.getByText('Doctor patients')).toBeInTheDocument();
  });

  it('sends a signed-in user from the sign-in page to the page they asked for', () => {
    setAccessToken(makeToken({ role: UserRole.Admin }));
    const { router } = renderRoutes(routes, {
      initialPath: '/login',
      initialState: { from: '/admin/staff' },
    });
    expect(screen.getByText('Staff')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/staff');
  });

  it('ignores a return path that leaves the app', () => {
    setAccessToken(makeToken({ role: UserRole.Admin }));
    const { router } = renderRoutes(routes, {
      initialPath: '/login',
      initialState: { from: '//evil.example' },
    });
    expect(router.state.location.pathname).toBe('/admin/staff');
  });
});
