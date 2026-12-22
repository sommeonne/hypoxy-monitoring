import type { PatientDto } from '@hypoxy/contracts';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  jsonResponse,
  makeBooking,
  makePatient,
  makeSession,
  requestBody,
  requestUrl,
} from '@/test/fixtures';
import { renderRoutes } from '@/test/render';
import { StartSessionDialog } from './start-session-dialog';

interface Sent {
  method: string;
  url: string;
  body: unknown;
}

function stubApi(withBaseline: PatientDto) {
  const sent: Sent[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = requestUrl(input);
      const method = init?.method ?? 'GET';
      if (method !== 'GET') sent.push({ method, url, body: requestBody(init) });
      if (url.endsWith('/baseline')) return Promise.resolve(jsonResponse(withBaseline));
      if (method === 'POST' && url.endsWith('/sessions')) {
        return Promise.resolve(jsonResponse(makeSession({ id: 'session-9' }), 201));
      }
      return Promise.resolve(jsonResponse([]));
    }),
  );
  return sent;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderDialog(patient: PatientDto) {
  const result = renderRoutes(
    [
      {
        path: '/patients/:id',
        element: (
          <StartSessionDialog
            patient={patient}
            booking={makeBooking()}
            open
            onOpenChange={vi.fn()}
          />
        ),
      },
      { path: '/sessions/:id', element: <p>Live session</p> },
    ],
    { initialPath: `/patients/${patient.id}` },
  );
  const dialog = await screen.findByRole('dialog');
  await waitFor(() => {
    expect(dialog).toContainElement(
      document.activeElement instanceof HTMLElement ? document.activeElement : null,
    );
  });
  return result;
}

describe('StartSessionDialog', () => {
  it('goes straight to the settings when the baseline is on file', async () => {
    stubApi(makePatient());
    await renderDialog(makePatient());
    expect(screen.queryByText('Baseline vitals are missing')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Steps' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Inhaled O₂ concentration')).toBeInTheDocument();
  });

  it('asks for the missing baseline first, then starts the session', async () => {
    const without = makePatient({
      baselineHeartRate: null,
      baselineRespiratoryRate: null,
      baselineTidalVolume: null,
    });
    const sent = stubApi(makePatient());
    const user = userEvent.setup();
    const { router } = await renderDialog(without);

    expect(screen.getByText('Baseline vitals are missing')).toBeInTheDocument();
    expect(screen.queryByLabelText('Inhaled O₂ concentration')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(await screen.findByText('Enter the heart rate')).toBeInTheDocument();
    expect(sent).toHaveLength(0);

    await user.type(screen.getByLabelText('Heart rate'), '62');
    await user.type(screen.getByLabelText('Respiratory rate'), '13');
    await user.type(screen.getByLabelText('Tidal volume'), '510');
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));

    expect(await screen.findByLabelText('Inhaled O₂ concentration')).toBeInTheDocument();
    expect(sent[0]).toMatchObject({
      method: 'PUT',
      url: expect.stringContaining('/patients/patient-1/baseline') as unknown,
      body: { baselineHeartRate: 62, baselineRespiratoryRate: 13, baselineTidalVolume: 510 },
    });

    await user.click(screen.getByRole('button', { name: 'Start session' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/sessions/session-9');
    });
    expect(sent[1]).toMatchObject({ method: 'POST', body: { bookingId: 'booking-1' } });
  });
});
