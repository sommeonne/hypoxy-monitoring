import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DEMO_USERS, UserRole, type AccessTokenPayload } from '@hypoxy/contracts';
import { AuthService } from './auth.service';
import { User } from '../users/user.entity';
import type { UsersService } from '../users/users.service';
import { durationToSeconds } from './auth.module';

function configWith(values: Record<string, string>): ConfigService {
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

const patient = Object.assign(new User(), {
  id: 'user-3',
  email: 'taras@example.com',
  firstName: 'Taras',
  lastName: 'Melnyk',
  role: UserRole.Patient,
  patientId: 'patient-1',
});

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 'test-secret' });
  const users = {
    findOne: jest.fn(),
    findByEmail: jest.fn(),
  } as unknown as jest.Mocked<UsersService>;

  it('puts the patient id into a patient token', () => {
    const service = new AuthService(jwt, users, configWith({}));
    const { accessToken } = service.signToken(patient);
    const payload = jwt.verify<AccessTokenPayload>(accessToken);
    expect(payload).toMatchObject({ sub: 'user-3', role: 'patient', patientId: 'patient-1' });
  });

  it('exchanges a code exactly once', () => {
    const service = new AuthService(jwt, users, configWith({}));
    const code = service.createCode(patient);
    expect(service.exchangeCode(code).accessToken).toEqual(expect.any(String));
    expect(() => service.exchangeCode(code)).toThrow(UnauthorizedException);
  });

  it('rejects an expired code', () => {
    const service = new AuthService(jwt, users, configWith({}));
    const code = service.createCode(patient, 0);
    expect(() => service.exchangeCode(code, 61_000)).toThrow(UnauthorizedException);
  });

  it('turns demo sign-in off unless DEMO_MODE is true', async () => {
    const service = new AuthService(jwt, users, configWith({}));
    await expect(service.demoLogin({ role: UserRole.Doctor })).rejects.toThrow(NotFoundException);
    expect(service.getConfig()).toEqual({
      googleEnabled: false,
      demoEnabled: false,
      demoAccounts: [],
      registration: 'closed',
    });
  });

  it('signs in any account by email, in demo mode only', async () => {
    users.findByEmail.mockResolvedValue(patient);
    const closed = new AuthService(jwt, users, configWith({}));
    await expect(closed.demoLogin({ email: patient.email })).rejects.toThrow(NotFoundException);
    expect(users.findByEmail).not.toHaveBeenCalled();

    const demo = new AuthService(jwt, users, configWith({ DEMO_MODE: 'true' }));
    const { accessToken } = await demo.demoLogin({ email: patient.email });
    expect(jwt.verify<AccessTokenPayload>(accessToken).sub).toBe('user-3');
    users.findByEmail.mockResolvedValue(null);
    await expect(demo.demoLogin({ email: 'nobody@example.com' })).rejects.toThrow(
      NotFoundException,
    );
  });

  it('signs in the demo account for the role in demo mode', async () => {
    const service = new AuthService(
      jwt,
      users,
      configWith({ DEMO_MODE: 'true', GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 's' }),
    );
    users.findOne.mockResolvedValue(
      Object.assign(new User(), {
        email: 'doctor@demo',
        firstName: 'O',
        lastName: 'K',
        id: DEMO_USERS.doctor.id,
        role: UserRole.Doctor,
        patientId: null,
      }),
    );
    await service.demoLogin({ role: UserRole.Doctor });
    expect(users.findOne).toHaveBeenCalledWith(DEMO_USERS.doctor.id);
    expect(service.getConfig()).toMatchObject({ googleEnabled: true, demoEnabled: true });
  });
});

describe('durationToSeconds', () => {
  it.each([
    ['90', 90],
    ['30m', 1800],
    ['12h', 43200],
    ['7d', 604800],
    ['soon', 43200],
  ])('reads %s', (value, seconds) => {
    expect(durationToSeconds(value)).toBe(seconds);
  });
});
