import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { Role, UserRole } from '@hypoxy/contracts';
import type { AuthUser, ServiceClient } from '@hypoxy/nest-common';
import { UsersService } from './users.service';
import { User } from './user.entity';
import type { SpecializationsService } from '../specializations/specializations.service';

type RepoMock = jest.Mocked<
  Pick<Repository<User>, 'findOne' | 'find' | 'save' | 'create' | 'remove' | 'delete' | 'count'>
>;

function makeUser(overrides: Partial<User> = {}): User {
  return Object.assign(new User(), {
    id: 'user-1',
    email: 'doc@clinic.com',
    firstName: 'Olena',
    lastName: 'Kovalenko',
    role: UserRole.Doctor,
    googleId: null,
    patientId: null,
    specialization: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  });
}

describe('UsersService', () => {
  let repo: RepoMock;
  let client: jest.Mocked<Pick<ServiceClient, 'get'>>;
  let service: UsersService;
  const admin: AuthUser = { id: 'admin-1', role: Role.Admin, patientId: null };

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn((entity) => Promise.resolve(entity as User)),
      create: jest.fn((data: Partial<User>) => Object.assign(new User(), data)),
      remove: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    } as unknown as RepoMock;
    client = { get: jest.fn() };
    const config = {
      get: jest.fn().mockReturnValue('http://patient-service'),
    } as unknown as ConfigService;
    service = new UsersService(
      repo as unknown as Repository<User>,
      { findOne: jest.fn() } as unknown as SpecializationsService,
      client as unknown as ServiceClient,
      config,
    );
  });

  describe('upsertPatientAccount', () => {
    it('creates a patient account linked to the patient record', async () => {
      repo.findOne.mockResolvedValue(null);
      const account = await service.upsertPatientAccount('patient-1', {
        email: 'taras@example.com',
        firstName: 'Taras',
        lastName: 'Melnyk',
      });
      expect(account).toMatchObject({
        role: UserRole.Patient,
        patientId: 'patient-1',
        email: 'taras@example.com',
      });
    });

    it('refuses an email that a staff member already uses', async () => {
      repo.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(makeUser({ email: 'doc@clinic.com' }));
      await expect(
        service.upsertPatientAccount('patient-1', {
          email: 'doc@clinic.com',
          firstName: 'A',
          lastName: 'B',
        }),
      ).rejects.toThrow(
        new ConflictException('The email doc@clinic.com already belongs to another staff member'),
      );
    });

    it('updates the existing account and drops a stale Google link when the email changes', async () => {
      const existing = makeUser({
        role: UserRole.Patient,
        patientId: 'patient-1',
        email: 'old@x.com',
        googleId: 'g-1',
      });
      repo.findOne.mockResolvedValueOnce(existing).mockResolvedValueOnce(null);
      const account = await service.upsertPatientAccount('patient-1', {
        email: 'new@x.com',
        firstName: 'T',
        lastName: 'M',
      });
      expect(account).toMatchObject({ email: 'new@x.com', googleId: null, firstName: 'T' });
    });
  });

  describe('removeStaff', () => {
    it('does not let an admin delete their own account', async () => {
      await expect(service.removeStaff('admin-1', admin)).rejects.toThrow(BadRequestException);
    });

    it('keeps the last administrator', async () => {
      repo.findOne.mockResolvedValue(makeUser({ id: 'admin-2', role: UserRole.Admin }));
      repo.count.mockResolvedValue(1);
      await expect(service.removeStaff('admin-2', admin)).rejects.toThrow(
        'The last administrator cannot be deleted',
      );
    });

    it('refuses to delete a doctor who still has patients', async () => {
      repo.findOne.mockResolvedValue(makeUser());
      client.get.mockResolvedValue({ count: 2 });
      await expect(service.removeStaff('user-1', admin)).rejects.toThrow(ConflictException);
      expect(repo.remove).not.toHaveBeenCalled();
    });

    it('deletes a doctor without patients', async () => {
      const doctor = makeUser();
      repo.findOne.mockResolvedValue(doctor);
      client.get.mockResolvedValue({ count: 0 });
      await service.removeStaff('user-1', admin);
      expect(repo.remove).toHaveBeenCalledWith(doctor);
    });

    it('answers 404 for a patient account', async () => {
      repo.findOne.mockResolvedValue(null);
      await expect(service.removeStaff('patient-user', admin)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findDoctorFor', () => {
    it('shows a patient only their own doctor', async () => {
      const patient: AuthUser = { id: 'user-3', role: Role.Patient, patientId: 'patient-1' };
      client.get.mockResolvedValue({ doctorId: 'doctor-1' });
      repo.findOne.mockResolvedValue(makeUser({ id: 'doctor-1' }));
      await expect(service.findDoctorFor('doctor-1', patient)).resolves.toMatchObject({
        id: 'doctor-1',
      });
      await expect(service.findDoctorFor('doctor-2', patient)).rejects.toThrow(NotFoundException);
    });
  });

  describe('signInWithGoogle', () => {
    const profile = { googleId: 'g-1', email: 'Doc@Clinic.com', firstName: 'Olena', lastName: 'K' };

    it('rejects an email without an account', async () => {
      repo.findOne.mockResolvedValue(null);
      await expect(service.signInWithGoogle(profile)).resolves.toBeNull();
    });

    it('links the Google id to the account with the same email, case-insensitively', async () => {
      repo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce(makeUser());
      const user = await service.signInWithGoogle(profile);
      expect(user?.googleId).toBe('g-1');
      expect(repo.findOne).toHaveBeenLastCalledWith({ where: { email: 'doc@clinic.com' } });
    });

    it('keeps the doctor-maintained name of a patient', async () => {
      const patient = makeUser({
        role: UserRole.Patient,
        firstName: 'Taras',
        lastName: 'Melnyk',
        email: 'doc@clinic.com',
      });
      repo.findOne.mockResolvedValueOnce(patient);
      const user = await service.signInWithGoogle(profile);
      expect(user).toMatchObject({ firstName: 'Taras', lastName: 'Melnyk' });
    });
  });
});
