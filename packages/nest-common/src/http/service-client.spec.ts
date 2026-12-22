import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@hypoxy/contracts';
import { ServiceClient, upstreamException } from './service-client';
import type { AuthUser } from '../auth/auth-user';

const doctor: AuthUser = { id: 'doctor-1', role: Role.Doctor, patientId: null };

function mockFetch(response: Response): jest.SpyInstance {
  return jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

describe('ServiceClient', () => {
  const client = new ServiceClient();

  afterEach(() => jest.restoreAllMocks());

  it('forwards the caller identity and parses JSON', async () => {
    const spy = mockFetch(new Response(JSON.stringify({ id: 's1' }), { status: 200 }));
    await expect(
      client.get<{ id: string }>('http://session', '/sessions/s1', doctor),
    ).resolves.toEqual({ id: 's1' });
    const [, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(init.headers).toMatchObject({ 'x-user-id': 'doctor-1', 'x-user-role': 'doctor' });
    expect(init.headers).toHaveProperty('x-internal-token');
  });

  it('sends a JSON body', async () => {
    const spy = mockFetch(new Response(null, { status: 204 }));
    await expect(client.put('http://user', '/x', doctor, { a: 1 })).resolves.toBeUndefined();
    const [, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PUT');
    expect(init.body).toBe('{"a":1}');
  });

  it('maps an error status to the Nest exception with the upstream message', async () => {
    mockFetch(new Response(JSON.stringify({ message: 'Patient p1 not found' }), { status: 404 }));
    await expect(client.get('http://patient', '/patients/p1', doctor)).rejects.toThrow(
      new NotFoundException('Patient p1 not found'),
    );
  });

  it('joins validation messages', async () => {
    mockFetch(new Response(JSON.stringify({ message: ['a is bad', 'b is bad'] }), { status: 409 }));
    await expect(client.get('http://x', '/y', doctor)).rejects.toThrow(
      new ConflictException('a is bad, b is bad'),
    );
  });

  it('turns a network failure into 502', async () => {
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));
    await expect(client.get('http://x', '/y', doctor)).rejects.toThrow(BadGatewayException);
  });
});

describe('upstreamException', () => {
  it('keeps 403 and hides unexpected statuses behind 502', () => {
    expect(upstreamException(403, 'no')).toBeInstanceOf(ForbiddenException);
    expect(upstreamException(500, 'boom')).toBeInstanceOf(BadGatewayException);
  });
});
