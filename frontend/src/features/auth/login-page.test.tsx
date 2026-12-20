import { DEMO_ACCOUNTS, RegistrationMode, UserRole, type AuthConfigDto } from '@hypoxy/contracts';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSession } from '@/lib/auth-store';
import { jsonResponse, makeToken, requestUrl } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { RedirectIfSignedIn } from './guards';
import { LoginPage } from './login-page';

const config: AuthConfigDto = {
  googleEnabled: true,
  demoEnabled: true,
  demoAccounts: [...DEMO_ACCOUNTS],
  registration: RegistrationMode.Google,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubApi(token: string) {
  const fetchMock = vi.fn<typeof fetch>((input) => {
    const url = requestUrl(input);
    if (url.endsWith('/auth/config')) return Promise.resolve(jsonResponse(config));
    if (url.endsWith('/auth/demo')) return Promise.resolve(jsonResponse({ accessToken: token }));
    return Promise.resolve(jsonResponse({ message: 'Not found' }, 404));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const routes = [
  {
    path: '/login',
    element: (
      <RedirectIfSignedIn>
        <LoginPage />
      </RedirectIfSignedIn>
    ),
  },
  { path: '/me', element: <p>Patient cabinet</p> },
];

describe('LoginPage', () => {
  it('offers Google and the demo accounts', async () => {
    stubApi(makeToken());
    renderRoutes(routes, { initialPath: '/login' });
    expect(await screen.findByRole('link', { name: /continue with google/i })).toHaveAttribute(
      'href',
      '/api/auth/google',
    );
    for (const account of DEMO_ACCOUNTS) {
      expect(screen.getByRole('button', { name: new RegExp(account.name) })).toBeInTheDocument();
    }
  });

  it('signs in with a demo account and opens the cabinet', async () => {
    const fetchMock = stubApi(makeToken({ role: UserRole.Patient, patientId: 'p-1' }));
    renderRoutes(routes, { initialPath: '/login' });
    await userEvent.click(await screen.findByRole('button', { name: /Taras Melnyk/ }));

    expect(await screen.findByText('Patient cabinet')).toBeInTheDocument();
    expect(getSession()?.user.role).toBe(UserRole.Patient);
    const demoCall = fetchMock.mock.calls.find(([url]) => requestUrl(url).endsWith('/auth/demo'));
    expect(demoCall?.[1]?.body).toBe(JSON.stringify({ role: 'patient' }));
  });

  it('shows why the Google sign-in failed', async () => {
    stubApi(makeToken());
    renderRoutes(routes, { initialPath: '/login?error=not_registered' });
    expect(await screen.findByText(/has no access/i)).toBeInTheDocument();
  });

  it('hides Google and offers the demo accounts when the server has Google turned off', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ ...config, googleEnabled: false })),
    );
    renderRoutes(routes, { initialPath: '/login' });
    await waitFor(() => {
      expect(screen.getByText(/pick a demo account/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: /continue with google/i })).not.toBeInTheDocument();
  });

  it('says sign-in is unavailable when neither Google nor the demo is on', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        jsonResponse({
          ...config,
          googleEnabled: false,
          demoAccounts: [],
          registration: RegistrationMode.Closed,
        }),
      ),
    );
    renderRoutes(routes, { initialPath: '/login' });
    await waitFor(() => {
      expect(screen.getByText(/Google sign-in is not set up/i)).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: 'Create an account' })).not.toBeInTheDocument();
  });

  it('links new patients to the registration when it is open', async () => {
    stubApi(makeToken());
    renderRoutes(routes, { initialPath: '/login' });
    expect(await screen.findByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/register',
    );
  });
});
