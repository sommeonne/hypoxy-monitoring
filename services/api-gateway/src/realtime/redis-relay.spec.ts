import { SessionStatus, type SessionDto } from '@hypoxy/contracts';
import type { HypoxyServer } from './events.gateway';
import { relay } from './redis-relay';

function fakeServer(): {
  server: HypoxyServer;
  sent: { rooms: string | string[]; event: string; payload: unknown }[];
} {
  const sent: { rooms: string | string[]; event: string; payload: unknown }[] = [];
  const server = {
    to: (rooms: string | string[]) => ({
      emit: (event: string, payload: unknown) => {
        sent.push({ rooms, event, payload });
        return true;
      },
    }),
  } as unknown as HypoxyServer;
  return { server, sent };
}

describe('relay', () => {
  it('sends readings only to the session room', () => {
    const { server, sent } = fakeServer();
    relay(server, 'measurements', JSON.stringify({ id: 'm1', sessionId: 's1' }));
    expect(sent).toEqual([
      { rooms: 'session:s1', event: 'measurement:new', payload: { id: 'm1', sessionId: 's1' } },
    ]);
  });

  it('sends alerts to the doctor', () => {
    const { server, sent } = fakeServer();
    relay(server, 'alerts', JSON.stringify({ id: 'a1', doctorId: 'd1' }));
    expect(sent[0]?.rooms).toBe('doctor:d1');
  });

  it('sends session updates to the doctor, the patient and the session room', () => {
    const { server, sent } = fakeServer();
    const session = {
      id: 's1',
      doctorId: 'd1',
      patientId: 'p1',
      status: SessionStatus.Completed,
    } as SessionDto;
    relay(server, 'sessions', JSON.stringify(session));
    expect(sent[0]).toMatchObject({
      rooms: ['doctor:d1', 'patient:p1', 'session:s1'],
      event: 'session:updated',
    });
  });

  it('ignores other channels', () => {
    const { server, sent } = fakeServer();
    relay(server, 'other', '{}');
    expect(sent).toHaveLength(0);
  });
});
