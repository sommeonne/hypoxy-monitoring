import {
  DEMO_ACCOUNTS,
  RegistrationMode,
  UserRole,
  type AuthConfigDto,
  type DoctorOptionDto,
  type RegisterPatientInput,
} from '@hypoxy/contracts';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSession } from '@/lib/auth-store';
import { jsonResponse, makeToken, requestBody, requestUrl } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { RedirectIfSignedIn } from './guards';
import { RegisterPage } from './register-page';

const doctors: DoctorOptionDto[] = [
  { id: 'doctor-1', firstName: 'Olena', lastName: 'Kovalenko', specialization: 'Sports medicine' },
  { id: 'doctor-2', firstName: 'Petro', lastName: 'Hnatiuk', specialization: null },
];

function configFor(registration: RegistrationMode): AuthConfigDto {
  return {
    googleEnabled: registration === RegistrationMode.Google,
    demoEnabled: true,
    demoAccounts: [...DEMO_ACCOUNTS],
    registration,
  };
}

function stubApi(registration: RegistrationMode, token = makeToken()) {
  const sent: { url: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = requestUrl(input);
      if (init?.method === 'POST') sent.push({ url, body: requestBody(init) });
      if (url.endsWith('/auth/config'))
        return Promise.resolve(jsonResponse(configFor(registration)));
      if (url.endsWith('/auth/registration/doctors')) return Promise.resolve(jsonResponse(doctors));
      if (url.endsWith('/auth/registration/ticket')) {
        return Promise.resolve(
          jsonResponse({ email: 'mariia@gmail.com', firstName: 'Mariia', lastName: 'Koval' }),
        );
      }
      if (url.endsWith('/auth/register'))
        return Promise.resolve(jsonResponse({ accessToken: token }));
      return Promise.resolve(jsonResponse({ message: 'Not found' }, 404));
    }),
  );
  return sent;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const routes = [
  {
    path: '/register',
    element: (
      <RedirectIfSignedIn>
        <RegisterPage />
      </RedirectIfSignedIn>
    ),
  },
  { path: '/me', element: <p>Patient cabinet</p> },
];

describe('RegisterPage', () => {
  it('registers a patient step by step with the chosen doctor', async () => {
    const sent = stubApi(
      RegistrationMode.Open,
      makeToken({ role: UserRole.Patient, patientId: 'patient-9' }),
    );
    const user = userEvent.setup();
    const { router } = renderRoutes(routes, { initialPath: '/register' });

    expect(await screen.findByText('Demo server')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Last name'), 'Koval');
    await user.type(screen.getByLabelText('First name'), 'Mariia');
    await user.type(screen.getByLabelText('Date of birth'), '1995-03-02');
    // The gender is still missing: the step does not let the patient on.
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Choose the gender')).toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Gender' }));
    await user.click(await screen.findByRole('option', { name: 'Female' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await user.type(await screen.findByLabelText('Email'), 'mariia@example.com');
    await user.type(screen.getByLabelText('Phone'), '+380501234567');
    await user.type(screen.getByLabelText('Address'), 'Kyiv');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await user.type(await screen.findByLabelText('Height'), '170');
    await user.type(screen.getByLabelText('Weight'), '60');
    await user.click(screen.getByRole('button', { name: 'Next' }));

    await user.click(await screen.findByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Choose a doctor')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: /Olena Kovalenko/ }));
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/me');
    });
    expect(getSession()?.user.role).toBe(UserRole.Patient);
    expect(sent.at(-1)).toEqual({
      url: expect.stringContaining('/auth/register') as unknown,
      body: {
        lastName: 'Koval',
        firstName: 'Mariia',
        patronymic: null,
        dateOfBirth: '1995-03-02',
        gender: 'Female',
        height: 170,
        weight: 60,
        email: 'mariia@example.com',
        phone: '+380501234567',
        address: 'Kyiv',
        doctorId: 'doctor-1',
        ticket: null,
      } satisfies RegisterPatientInput,
    });
  });

  it('starts with Google when Google sign-in is on', async () => {
    stubApi(RegistrationMode.Google);
    renderRoutes(routes, { initialPath: '/register' });
    expect(await screen.findByRole('link', { name: /continue with google/i })).toHaveAttribute(
      'href',
      '/api/auth/google',
    );
    expect(screen.queryByLabelText('Last name')).not.toBeInTheDocument();
  });

  it('fills in the Google profile from the ticket and locks the email', async () => {
    stubApi(RegistrationMode.Google);
    const user = userEvent.setup();
    renderRoutes(routes, { initialPath: '/register?ticket=abc' });
    expect(await screen.findByLabelText('Last name')).toHaveValue('Koval');
    expect(screen.queryByText('Demo server')).not.toBeInTheDocument();
    // Contacts open after the first step is done; the email is the Google one.
    await user.type(screen.getByLabelText('Date of birth'), '1995-03-02');
    await user.click(screen.getByRole('combobox', { name: 'Gender' }));
    await user.click(await screen.findByRole('option', { name: 'Female' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    const email = await screen.findByLabelText('Email');
    expect(email).toHaveValue('mariia@gmail.com');
    expect(email).toHaveAttribute('readonly');
  });

  it('says so when registration is closed', async () => {
    stubApi(RegistrationMode.Closed);
    renderRoutes(routes, { initialPath: '/register' });
    expect(await screen.findByText('Registration is closed')).toBeInTheDocument();
  });
});
