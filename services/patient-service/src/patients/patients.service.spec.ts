import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { Gender, Role, type PatientInput } from '@hypoxy/contracts';
import type { AuthUser, ServiceClient } from '@hypoxy/nest-common';
import { PatientsService } from './patients.service';
import { Patient } from './patient.entity';
import type { GroupsService } from '../groups/groups.service';

const doctor: AuthUser = { id: 'doctor-1', role: Role.Doctor, patientId: null };
const otherDoctor: AuthUser = { id: 'doctor-2', role: Role.Doctor, patientId: null };

const input: PatientInput = {
  cardNumber: 'HX-1',
  firstName: 'Taras',
  lastName: 'Melnyk',
  patronymic: null,
  dateOfBirth: '1990-01-01',
  gender: Gender.Male,
  groupId: null,
  height: 180,
  weight: 80,
  address: 'Kyiv',
  phone: '+380501112233',
  email: 'taras@example.com',
};

function makePatient(overrides: Partial<Patient> = {}): Patient {
  return Object.assign(new Patient(), {
    ...input,
    id: 'patient-1',
    doctorId: doctor.id,
    group: null,
    baselineHeartRate: null,
    baselineRespiratoryRate: null,
    baselineTidalVolume: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    ...overrides,
  });
}

describe('PatientsService', () => {
  let repo: jest.Mocked<
    Pick<
      Repository<Patient>,
      'findOne' | 'find' | 'exists' | 'save' | 'create' | 'update' | 'softRemove' | 'count'
    >
  >;
  let client: jest.Mocked<Pick<ServiceClient, 'get' | 'put' | 'delete'>>;
  let groups: jest.Mocked<Pick<GroupsService, 'findOne'>>;
  let service: PatientsService;

  beforeEach(() => {
    repo = {
      findOne: jest.fn(),
      find: jest.fn(),
      exists: jest.fn().mockResolvedValue(false),
      save: jest.fn((entity: Patient) => Promise.resolve(entity)),
      create: jest.fn((data: Partial<Patient>) => Object.assign(new Patient(), data)),
      update: jest.fn(),
      softRemove: jest.fn(),
      count: jest.fn(),
    } as unknown as typeof repo;
    client = { get: jest.fn(), put: jest.fn().mockResolvedValue({}), delete: jest.fn() };
    groups = { findOne: jest.fn() };
    const config = { get: jest.fn() } as unknown as ConfigService;
    service = new PatientsService(
      repo as unknown as Repository<Patient>,
      groups as unknown as GroupsService,
      client as unknown as ServiceClient,
      config,
    );
  });

  describe('findAccessible', () => {
    it('hides another doctor’s patient behind a 404', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      await expect(service.findAccessible('patient-1', otherDoctor)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lets a patient read only their own record', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      const self: AuthUser = { id: 'u', role: Role.Patient, patientId: 'patient-1' };
      const stranger: AuthUser = { id: 'u2', role: Role.Patient, patientId: 'patient-9' };
      await expect(service.findAccessible('patient-1', self)).resolves.toMatchObject({
        id: 'patient-1',
      });
      await expect(service.findAccessible('patient-1', stranger)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('creates the sign-in account with the same id, then the record', async () => {
      const patient = await service.create(doctor.id, input);
      const [, path, , body] = client.put.mock.calls[0] as [string, string, AuthUser, unknown];
      expect(path).toBe(`/internal/patient-accounts/${patient.id}`);
      expect(body).toEqual({ email: 'taras@example.com', firstName: 'Taras', lastName: 'Melnyk' });
      expect(patient).toMatchObject({ doctorId: 'doctor-1', cardNumber: 'HX-1' });
    });

    it('refuses a card number in use', async () => {
      repo.exists.mockResolvedValue(true);
      await expect(service.create(doctor.id, input)).rejects.toThrow(ConflictException);
      expect(client.put).not.toHaveBeenCalled();
    });

    it('removes the account again when the insert fails', async () => {
      repo.save.mockRejectedValue(new Error('db down'));
      await expect(service.create(doctor.id, input)).rejects.toThrow('db down');
      expect(client.delete).toHaveBeenCalledTimes(1);
    });

    it('rejects an unknown group', async () => {
      groups.findOne.mockRejectedValue(new NotFoundException());
      await expect(service.create(doctor.id, { ...input, groupId: 'g-x' })).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('update', () => {
    it('syncs the account only when the email or the name changes', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      await service.update('patient-1', doctor, { ...input, height: 181 });
      expect(client.put).not.toHaveBeenCalled();
      await service.update('patient-1', doctor, { ...input, email: 'new@example.com' });
      expect(client.put).toHaveBeenCalledTimes(1);
    });

    it('restores the old account when the update fails', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      repo.update.mockRejectedValue(new Error('db down'));
      await expect(
        service.update('patient-1', doctor, { ...input, email: 'new@example.com' }),
      ).rejects.toThrow();
      const restored = client.put.mock.calls[1]?.[3];
      expect(restored).toMatchObject({ email: 'taras@example.com' });
    });
  });

  describe('remove', () => {
    it('refuses while the patient has a live session', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      client.get.mockResolvedValue({ count: 1 });
      await expect(service.remove('patient-1', doctor)).rejects.toThrow(ConflictException);
      expect(repo.softRemove).not.toHaveBeenCalled();
    });

    it('refuses while the patient has an upcoming booking', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      client.get.mockImplementation((_base: string, path: string) =>
        Promise.resolve({ count: path.endsWith('/upcoming-bookings/count') ? 1 : 0 }),
      );
      await expect(service.remove('patient-1', doctor)).rejects.toThrow(
        'Cancel the upcoming bookings before you delete this patient',
      );
      expect(repo.softRemove).not.toHaveBeenCalled();
    });

    it('soft-deletes the record and removes the account', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      client.get.mockResolvedValue({ count: 0 });
      await service.remove('patient-1', doctor);
      expect(repo.softRemove).toHaveBeenCalled();
      expect(client.delete).toHaveBeenCalledWith(
        expect.any(String),
        '/internal/patient-accounts/patient-1',
        expect.anything(),
      );
    });
  });
  describe('registerSelf', () => {
    it('stores the patient for the chosen doctor with a generated card number', async () => {
      const { cardNumber: _card, groupId: _group, ...profile } = input;
      const patient = await service.registerSelf({ ...profile, doctorId: 'doctor-7' });
      expect(patient.doctorId).toBe('doctor-7');
      expect(patient.cardNumber).toMatch(/^HX-\d{6}$/);
      expect(patient.groupId).toBeNull();
      expect(patient.baselineHeartRate).toBeNull();
      expect(client.put).toHaveBeenCalledWith(
        expect.any(String),
        expect.stringMatching(/^\/internal\/patient-accounts\//),
        expect.anything(),
        { email: input.email, firstName: input.firstName, lastName: input.lastName },
      );
    });

    it('gives up after five card numbers in a row are taken', async () => {
      const { cardNumber: _card, groupId: _group, ...profile } = input;
      repo.exists.mockResolvedValue(true);
      await expect(service.registerSelf({ ...profile, doctorId: 'doctor-7' })).rejects.toThrow(
        ConflictException,
      );
      expect(repo.exists).toHaveBeenCalledTimes(5);
      expect(client.put).not.toHaveBeenCalled();
    });
  });

  describe('setBaseline', () => {
    const baseline = {
      baselineHeartRate: 62,
      baselineRespiratoryRate: 14,
      baselineTidalVolume: 500,
    };

    it('writes the three vitals for the patient’s own doctor', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      await service.setBaseline('patient-1', doctor, baseline);
      expect(repo.update).toHaveBeenCalledWith({ id: 'patient-1' }, baseline);
    });

    it('hides another doctor’s patient behind a 404', async () => {
      repo.findOne.mockResolvedValue(makePatient());
      await expect(service.setBaseline('patient-1', otherDoctor, baseline)).rejects.toThrow(
        NotFoundException,
      );
      expect(repo.update).not.toHaveBeenCalled();
    });
  });
});
