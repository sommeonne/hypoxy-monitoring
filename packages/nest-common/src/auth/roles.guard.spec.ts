import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@hypoxy/contracts';
import { RolesGuard, type RequestWithUser } from './roles.guard';
import { PUBLIC_KEY, ROLES_KEY } from './roles.decorator';
import { identityHeaders, readAuthUser, SERVICE_IDENTITY } from './auth-user';
import { internalToken, isInternalTokenValid } from './internal-token';

function contextFor(
  headers: Record<string, string>,
  metadata: Record<string, unknown>,
): {
  context: ExecutionContext;
  request: RequestWithUser;
} {
  const request = { headers } as unknown as RequestWithUser;
  const handler = (): void => undefined;
  class Controller {}
  Reflect.defineMetadata(ROLES_KEY, metadata[ROLES_KEY], handler);
  Reflect.defineMetadata(PUBLIC_KEY, metadata[PUBLIC_KEY], handler);
  const context = {
    getHandler: () => handler,
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

const doctorHeaders = {
  'x-internal-token': internalToken(),
  'x-user-id': 'doctor-1',
  'x-user-role': 'doctor',
};

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('lets anyone call a public route', () => {
    const { context } = contextFor({}, { [PUBLIC_KEY]: true });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('rejects a request without the internal token', () => {
    const { 'x-internal-token': _token, ...withoutToken } = doctorHeaders;
    const { context } = contextFor(withoutToken, { [ROLES_KEY]: [Role.Doctor] });
    expect(() => guard.canActivate(context)).toThrow('Unknown caller');
  });

  it('rejects a request without identity headers', () => {
    const { context } = contextFor(
      { 'x-internal-token': internalToken() },
      { [ROLES_KEY]: [Role.Doctor] },
    );
    expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
  });

  it('denies a route that declares no roles', () => {
    const { context } = contextFor(doctorHeaders, {});
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('denies a role that is not listed', () => {
    const { context } = contextFor(doctorHeaders, { [ROLES_KEY]: [Role.Admin] });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('allows a listed role and attaches the caller to the request', () => {
    const { context, request } = contextFor(doctorHeaders, {
      [ROLES_KEY]: [Role.Doctor, Role.Patient],
    });
    expect(guard.canActivate(context)).toBe(true);
    expect(request.authUser).toEqual({ id: 'doctor-1', role: Role.Doctor, patientId: null });
  });
});

describe('readAuthUser', () => {
  it('reads a patient with the patient id', () => {
    expect(
      readAuthUser({ 'x-user-id': 'u1', 'x-user-role': 'patient', 'x-patient-id': 'p1' }),
    ).toEqual({
      id: 'u1',
      role: Role.Patient,
      patientId: 'p1',
    });
  });

  it('rejects a patient without a patient id', () => {
    expect(readAuthUser({ 'x-user-id': 'u1', 'x-user-role': 'patient' })).toBeNull();
  });

  it('ignores a patient id sent for another role', () => {
    expect(readAuthUser({ ...doctorHeaders, 'x-patient-id': 'p1' })?.patientId).toBeNull();
  });

  it('rejects an unknown role', () => {
    expect(readAuthUser({ 'x-user-id': 'u1', 'x-user-role': 'root' })).toBeNull();
  });

  it('round-trips through identityHeaders', () => {
    expect(readAuthUser(identityHeaders(SERVICE_IDENTITY))).toEqual(SERVICE_IDENTITY);
  });
});

describe('internal token', () => {
  it('compares in constant time and rejects other values', () => {
    expect(isInternalTokenValid('abc', 'abc')).toBe(true);
    expect(isInternalTokenValid('abd', 'abc')).toBe(false);
    expect(isInternalTokenValid('ab', 'abc')).toBe(false);
    expect(isInternalTokenValid(undefined, 'abc')).toBe(false);
  });

  it('is required in production', () => {
    expect(() => internalToken({ NODE_ENV: 'production' })).toThrow('INTERNAL_API_TOKEN');
    expect(internalToken({ INTERNAL_API_TOKEN: 'set' })).toBe('set');
  });
});
