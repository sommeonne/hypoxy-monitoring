import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { internalToken } from '@hypoxy/nest-common';
import { TokenVerifier, bearerToken } from '../auth/token-verifier';
import { ProxyService } from './proxy.service';
import { isForbiddenPath, isPublicPath, resolveRoute } from './routes';

const jwt = new JwtService({ secret: 'test-secret' });
const verifier = new TokenVerifier(jwt);
const config = { get: (_key: string, fallback?: string) => fallback } as unknown as ConfigService;

/** Captures the request the proxy would forward, instead of opening a connection. */
class TestProxyService extends ProxyService {
  forwarded: { target: string; headers: Request['headers'] }[] = [];

  protected override createProxy(target: string): RequestHandler {
    return (req) => {
      this.forwarded.push({ target, headers: { ...req.headers } });
    };
  }
}

function request(path: string, headers: Record<string, string> = {}): Request {
  return { path, headers: { ...headers } } as unknown as Request;
}

function response(): Response & { statusCode: number; body: unknown } {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(body: unknown) {
      res.body = body;
      return res;
    },
  };
  return res as unknown as Response & { statusCode: number; body: unknown };
}

describe('routes', () => {
  it('maps prefixes to services', () => {
    expect(resolveRoute('/api/patients/me')).toBe('PATIENT_SERVICE_URL');
    expect(resolveRoute('/api/patientsX')).toBeNull();
    expect(resolveRoute('/api/unknown')).toBeNull();
  });

  it('opens only the sign-in routes', () => {
    expect(isPublicPath('/api/auth/demo')).toBe(true);
    expect(isPublicPath('/api/users/me')).toBe(false);
  });

  it.each([
    '/api/users/internal/x',
    '/api/users/../internal/patient-accounts/1',
    '/api/users/%2e%2e/x',
    '/api/users/%E0%A4%A',
  ])('blocks %s', (path) => {
    expect(isForbiddenPath(path)).toBe(true);
  });

  it('reads a bearer token', () => {
    expect(bearerToken('Bearer abc')).toBe('abc');
    expect(bearerToken('Basic abc')).toBeNull();
    expect(bearerToken(undefined)).toBeNull();
  });
});

describe('TokenVerifier', () => {
  it('accepts a patient token with a patient id', () => {
    const token = jwt.sign({ sub: 'u1', role: 'patient', patientId: 'p1' });
    expect(verifier.verify(token)?.user).toEqual({ id: 'u1', role: 'patient', patientId: 'p1' });
  });

  it('never accepts the service role from a token', () => {
    expect(verifier.verify(jwt.sign({ sub: 'u1', role: 'service' }))).toBeNull();
  });

  it('rejects a patient token without a patient id and a foreign signature', () => {
    expect(verifier.verify(jwt.sign({ sub: 'u1', role: 'patient' }))).toBeNull();
    expect(
      verifier.verify(new JwtService({ secret: 'other' }).sign({ sub: 'u1', role: 'admin' })),
    ).toBeNull();
  });
});

describe('ProxyService', () => {
  const next: NextFunction = jest.fn();
  const doctorToken = jwt.sign({ sub: 'doctor-1', role: 'doctor' });

  it('drops identity headers a client sends on a public route', () => {
    const proxy = new TestProxyService(config, verifier);
    proxy.handle(
      request('/api/auth/demo', {
        'x-user-id': 'admin-1',
        'x-user-role': 'admin',
        'x-internal-token': 'guess',
      }),
      response(),
      next,
    );
    const forwarded = proxy.forwarded[0];
    expect(forwarded?.target).toBe('http://user-service:3007');
    expect(forwarded?.headers['x-user-id']).toBeUndefined();
    expect(forwarded?.headers['x-user-role']).toBeUndefined();
    expect(forwarded?.headers['x-internal-token']).toBe(internalToken());
  });

  it('replaces spoofed identity headers with the token identity', () => {
    const proxy = new TestProxyService(config, verifier);
    proxy.handle(
      request('/api/patients', {
        authorization: `Bearer ${doctorToken}`,
        'x-user-role': 'admin',
        'x-patient-id': 'p9',
      }),
      response(),
      next,
    );
    const headers = proxy.forwarded[0]?.headers;
    expect(headers).toMatchObject({ 'x-user-id': 'doctor-1', 'x-user-role': 'doctor' });
    expect(headers?.['x-patient-id']).toBeUndefined();
    expect(headers?.authorization).toBeUndefined();
  });

  it('answers 401 without a valid token', () => {
    const proxy = new TestProxyService(config, verifier);
    const res = response();
    proxy.handle(request('/api/patients', { authorization: 'Bearer nope' }), res, next);
    expect(res.statusCode).toBe(401);
    expect(proxy.forwarded).toHaveLength(0);
  });

  it('answers 404 for internal routes, even with a token', () => {
    const proxy = new TestProxyService(config, verifier);
    const res = response();
    proxy.handle(
      request('/api/users/internal/patient-accounts/1', { authorization: `Bearer ${doctorToken}` }),
      res,
      next,
    );
    expect(res.statusCode).toBe(404);
  });

  it('passes other paths on to Nest', () => {
    const proxy = new TestProxyService(config, verifier);
    const pass = jest.fn();
    proxy.handle(request('/health'), response(), pass);
    expect(pass).toHaveBeenCalled();
  });
});
