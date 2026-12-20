import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { Gender, RegistrationMode, UserRole, type RegisterPatientInput } from '@hypoxy/contracts';
import type { ServiceClient } from '@hypoxy/nest-common';
import type { AuthService } from './auth.service';
import { RegistrationService } from './registration.service';
import { User } from '../users/user.entity';
import type { UsersService } from '../users/users.service';

const DOCTOR_ID = '00000000-0000-4000-8000-000000000002';

function configWith(values: Record<string, string>): ConfigService {
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}
const GOOGLE = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };
const DEMO = { DEMO_MODE: 'true' };

const input: RegisterPatientInput = {
  firstName: 'Mariia',
  lastName: 'Koval',
  patronymic: null,
  dateOfBirth: '1995-03-02',
  gender: Gender.Female,
  height: 170,
  weight: 60,
  address: 'Kyiv',
  phone: '+380501234567',
  email: 'mariia@example.com',
  doctorId: DOCTOR_ID,
};

const account = Object.assign(new User(), {
  id: 'user-9',
  email: input.email,
  role: UserRole.Patient,
  patientId: 'patient-9',
});

describe('RegistrationService', () => {
  let users: jest.Mocked<
    Pick<
      UsersService,
      'findDoctor' | 'findDoctors' | 'findByEmail' | 'findPatientAccount' | 'linkGoogle'
    >
  >;
  let client: jest.Mocked<Pick<ServiceClient, 'post'>>;
  let auth: jest.Mocked<Pick<AuthService, 'signToken'>>;

  function serviceWith(values: Record<string, string>): RegistrationService {
    return new RegistrationService(
      users as unknown as UsersService,
      auth as unknown as AuthService,
      client as unknown as ServiceClient,
      configWith(values),
    );
  }

  beforeEach(() => {
    users = {
      findDoctor: jest.fn().mockResolvedValue(new User()),
      findDoctors: jest.fn().mockResolvedValue([]),
      findByEmail: jest.fn().mockResolvedValue(null),
      findPatientAccount: jest.fn().mockResolvedValue(account),
      linkGoogle: jest.fn((user: User, googleId: string) =>
        Promise.resolve(Object.assign(user, { googleId })),
      ),
    };
    client = { post: jest.fn().mockResolvedValue({ id: 'patient-9' }) };
    auth = { signToken: jest.fn().mockReturnValue({ accessToken: 'token' }) };
  });

  it('picks the mode from the server set-up', () => {
    expect(serviceWith({ ...GOOGLE, ...DEMO }).mode()).toBe(RegistrationMode.Google);
    expect(serviceWith(DEMO).mode()).toBe(RegistrationMode.Open);
    expect(serviceWith({}).mode()).toBe(RegistrationMode.Closed);
  });

  it('is closed without Google and without demo mode', async () => {
    const service = serviceWith({});
    await expect(service.register(input)).rejects.toThrow(NotFoundException);
    await expect(service.doctorOptions()).rejects.toThrow(NotFoundException);
    expect(client.post).not.toHaveBeenCalled();
  });

  it('registers with any email on a demo server and signs the patient in', async () => {
    const service = serviceWith(DEMO);
    await expect(service.register(input)).resolves.toEqual({ accessToken: 'token' });
    expect(client.post).toHaveBeenCalledWith(
      expect.any(String),
      '/internal/patients',
      expect.objectContaining({ role: 'service' }),
      { ...input },
    );
    expect(users.linkGoogle).not.toHaveBeenCalled();
    expect(auth.signToken).toHaveBeenCalledWith(account);
  });

  it('with Google on, needs a fresh ticket and links the Google account', async () => {
    const service = serviceWith(GOOGLE);
    await expect(service.register(input)).rejects.toThrow(UnauthorizedException);

    const ticket =
      service.createTicket({
        googleId: 'google-9',
        email: ' Mariia@Example.com ',
        firstName: 'Mariia',
        lastName: 'Koval',
      }) ?? '';
    expect(service.readTicket(ticket)).toEqual({
      email: 'mariia@example.com',
      firstName: 'Mariia',
      lastName: 'Koval',
    });
    await expect(service.register({ ...input, ticket })).resolves.toEqual({
      accessToken: 'token',
    });
    expect(users.linkGoogle).toHaveBeenCalledWith(account, 'google-9');
    // The ticket works once.
    expect(() => service.readTicket(ticket)).toThrow(UnauthorizedException);
  });

  it('refuses an email other than the Google account’s', async () => {
    const service = serviceWith(GOOGLE);
    const ticket =
      service.createTicket({
        googleId: 'google-9',
        email: 'someone@example.com',
        firstName: '',
        lastName: '',
      }) ?? '';
    await expect(service.register({ ...input, ticket })).rejects.toThrow(BadRequestException);
    expect(client.post).not.toHaveBeenCalled();
  });

  it('refuses an unknown doctor and a taken email before it stores anything', async () => {
    const service = serviceWith(DEMO);
    users.findDoctor.mockRejectedValueOnce(new NotFoundException());
    await expect(service.register(input)).rejects.toThrow('Choose a doctor from the list');
    users.findByEmail.mockResolvedValueOnce(account);
    await expect(service.register(input)).rejects.toThrow(ConflictException);
    expect(client.post).not.toHaveBeenCalled();
  });

  it('lists doctors without their contact details', async () => {
    users.findDoctors.mockResolvedValue([
      Object.assign(new User(), {
        id: DOCTOR_ID,
        firstName: 'Olena',
        lastName: 'Kovalenko',
        email: 'doctor@example.com',
        specialization: { id: 's', name: 'Sports medicine' },
      }),
    ]);
    await expect(serviceWith(DEMO).doctorOptions()).resolves.toEqual([
      {
        id: DOCTOR_ID,
        firstName: 'Olena',
        lastName: 'Kovalenko',
        specialization: 'Sports medicine',
      },
    ]);
  });
});
