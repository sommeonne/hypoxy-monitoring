import type { PatientDto, PatientInput } from '@hypoxy/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makePatient, requestBody, requestUrl } from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { PatientFormDialog } from './patient-form-dialog';
import { BASELINE_STEP } from './patient-schema';

interface Sent {
  method: string;
  url: string;
  body: unknown;
}

function stubApi(saved: PatientDto) {
  const sent: Sent[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? 'GET';
      if (url.includes('/groups')) return Promise.resolve(jsonResponse([]));
      if (method !== 'GET') {
        sent.push({ method, url, body: requestBody(init) });
        return Promise.resolve(jsonResponse(saved));
      }
      return Promise.resolve(jsonResponse({ message: 'Not found' }, 404));
    }),
  );
  return sent;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Renders the open dialog and waits for it to take the focus, as a user would. */
async function renderDialog(props: { patient?: PatientDto; initialStep?: number } = {}) {
  const result = renderRoutes(
    [
      {
        path: '/patients',
        element: <PatientFormDialog open onOpenChange={vi.fn()} {...props} />,
      },
      { path: '/patients/:id', element: <p>Patient page</p> },
    ],
    { initialPath: '/patients' },
  );
  const dialog = await screen.findByRole('dialog');
  await waitFor(() => {
    expect(dialog).toContainElement(
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
    );
  });
  return result;
}

const currentStep = () => screen.getByRole('listitem', { current: 'step' });

describe('PatientFormDialog', () => {
  it('shows four steps and checks each step before the next one opens', async () => {
    stubApi(makePatient());
    const user = userEvent.setup();
    await renderDialog();

    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(currentStep()).toHaveTextContent('Personal details');
    expect(screen.getByRole('button', { name: /step 2: contacts/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Enter the card number')).toBeInTheDocument();
    expect(screen.getByText('Choose the gender')).toBeInTheDocument();
    expect(currentStep()).toHaveTextContent('Personal details');
    // The final button shows only on the last step of a new patient.
    expect(screen.queryByRole('button', { name: 'Add patient' })).not.toBeInTheDocument();
  });

  it('saves an edited patient from any step', async () => {
    const patient = makePatient();
    const sent = stubApi(patient);
    const user = userEvent.setup();
    await renderDialog({ patient });

    // Editing opens every step: all of them are done and can be clicked.
    for (const name of [/step 1/i, /step 2/i, /step 3/i, /step 4/i]) {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    }
    const firstName = screen.getByLabelText('First name');
    await user.clear(firstName);
    await user.type(firstName, 'Taras-Ivan');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]?.method).toBe('PUT');
    expect(sent[0]?.url).toContain('/patients/patient-1');
    expect(sent[0]?.body).toMatchObject<Partial<PatientInput>>({
      firstName: 'Taras-Ivan',
      cardNumber: 'HX-1001',
      baselineHeartRate: 64,
    });
  });

  it('opens the step with a problem when saving fails the checks', async () => {
    const patient = makePatient();
    const sent = stubApi(patient);
    const user = userEvent.setup();
    await renderDialog({ patient });

    await user.click(screen.getByRole('button', { name: /step 2: contacts/i }));
    const email = screen.getByLabelText('Email');
    await user.clear(email);
    await user.type(email, 'not-an-email');
    await user.click(screen.getByRole('button', { name: /step 1: personal details/i }));
    expect(currentStep()).toHaveTextContent('Personal details');

    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => {
      expect(currentStep()).toHaveTextContent('Contacts');
    });
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it('opens at the baseline step when asked to', async () => {
    stubApi(makePatient());
    await renderDialog({
      patient: makePatient({ baselineHeartRate: null }),
      initialStep: BASELINE_STEP,
    });
    expect(currentStep()).toHaveTextContent('Baseline vitals');
    const section = screen.getByRole('region', { name: 'Baseline vitals' });
    expect(within(section).getByLabelText('Heart rate')).toHaveValue('');
    expect(within(section).getByLabelText('Tidal volume')).toHaveValue('520');
  });
});
