import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt, randomUUID } from 'node:crypto';
import { ILike, Not, Repository, type FindOptionsWhere } from 'typeorm';
import {
  Role,
  type BaselineVitals,
  type CountDto,
  type PatientAccountInput,
  type PatientFilters,
  type PatientInput,
  type SelfRegisteredPatientInput,
} from '@hypoxy/contracts';
import { SERVICE_IDENTITY, ServiceClient, serviceUrl, type AuthUser } from '@hypoxy/nest-common';
import { Patient } from './patient.entity';
import { GroupsService } from '../groups/groups.service';

@Injectable()
export class PatientsService {
  private readonly logger = new Logger(PatientsService.name);

  constructor(
    @InjectRepository(Patient) private readonly repo: Repository<Patient>,
    private readonly groups: GroupsService,
    private readonly client: ServiceClient,
    private readonly config: ConfigService,
  ) {}

  /** A doctor lists their own patients; an admin lists all of them. */
  findForUser(user: AuthUser, filters: PatientFilters): Promise<Patient[]> {
    const where: FindOptionsWhere<Patient> = user.role === Role.Admin ? {} : { doctorId: user.id };
    if (filters.cardNumber) where.cardNumber = ILike(`%${escapeLike(filters.cardNumber)}%`);
    if (filters.groupId) where.groupId = filters.groupId;
    return this.repo.find({ where, order: { cardNumber: 'ASC' } });
  }

  /**
   * Returns a patient the caller may see: an admin sees every patient, a doctor their own
   * patients, a patient only their own record. Anything else is reported as missing, so ids
   * cannot be probed.
   */
  async findAccessible(id: string, user: AuthUser): Promise<Patient> {
    const patient = await this.repo.findOne({ where: { id } });
    const allowed =
      patient !== null &&
      (user.role === Role.Service ||
        user.role === Role.Admin ||
        (user.role === Role.Doctor && patient.doctorId === user.id) ||
        (user.role === Role.Patient && user.patientId === patient.id));
    if (!allowed) throw new NotFoundException('Patient not found');
    return patient;
  }

  /** For other services. Includes deleted patients, so old sessions still show a name. */
  async findForService(id: string): Promise<Patient> {
    const patient = await this.repo.findOne({ where: { id }, withDeleted: true });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  async countForDoctor(doctorId: string): Promise<CountDto> {
    return { count: await this.repo.count({ where: { doctorId } }) };
  }

  async create(doctorId: string, dto: PatientInput): Promise<Patient> {
    await this.assertCardNumberFree(dto.cardNumber);
    await this.assertGroupExists(dto.groupId);
    const id = randomUUID();
    // The account comes first: a taken email fails here, before anything is stored.
    await this.upsertAccount(id, accountInput(dto));
    try {
      return await this.repo.save(this.repo.create({ ...normalize(dto), id, doctorId }));
    } catch (error) {
      await this.removeAccount(id);
      throw error;
    }
  }

  /**
   * Stores a patient who registered by themselves. user-service has already checked the
   * doctor and the email. The clinic's fields stay empty: the card number is generated, and
   * the doctor adds the group and the baseline vitals.
   */
  async registerSelf(dto: SelfRegisteredPatientInput): Promise<Patient> {
    const { doctorId, ...profile } = dto;
    return this.create(doctorId, { ...profile, cardNumber: await this.freeCardNumber() });
  }

  /** Records the resting vitals that sessions compare with. */
  async setBaseline(id: string, user: AuthUser, dto: BaselineVitals): Promise<Patient> {
    const patient = await this.findAccessible(id, user);
    await this.repo.update(
      { id: patient.id },
      {
        baselineHeartRate: dto.baselineHeartRate,
        baselineRespiratoryRate: dto.baselineRespiratoryRate,
        baselineTidalVolume: dto.baselineTidalVolume,
      },
    );
    return this.findAccessible(id, user);
  }

  async update(id: string, doctor: AuthUser, dto: PatientInput): Promise<Patient> {
    const patient = await this.findAccessible(id, doctor);
    await this.assertCardNumberFree(dto.cardNumber, patient.id);
    await this.assertGroupExists(dto.groupId);
    const previousAccount = accountInput(patient);
    const nextAccount = accountInput(dto);
    const accountChanged = JSON.stringify(previousAccount) !== JSON.stringify(nextAccount);
    if (accountChanged) await this.upsertAccount(patient.id, nextAccount);
    try {
      // `update` writes only these columns, so the eager group relation cannot override groupId.
      await this.repo.update({ id: patient.id }, normalize(dto));
      return await this.findAccessible(id, doctor);
    } catch (error) {
      if (accountChanged)
        await this.upsertAccount(patient.id, previousAccount).catch(() => undefined);
      throw error;
    }
  }

  async remove(id: string, actor: AuthUser): Promise<void> {
    const patient = await this.findAccessible(id, actor);
    const { count } = await this.client.get<CountDto>(
      serviceUrl(this.config, 'SESSION_SERVICE_URL'),
      `/internal/patients/${patient.id}/active-sessions/count`,
      SERVICE_IDENTITY,
    );
    if (count > 0)
      throw new ConflictException('End the live session before you delete this patient');
    const upcoming = await this.client.get<CountDto>(
      serviceUrl(this.config, 'SESSION_SERVICE_URL'),
      `/internal/patients/${patient.id}/upcoming-bookings/count`,
      SERVICE_IDENTITY,
    );
    if (upcoming.count > 0)
      throw new ConflictException('Cancel the upcoming bookings before you delete this patient');
    await this.repo.softRemove(patient);
    await this.removeAccount(patient.id);
  }

  private async assertCardNumberFree(cardNumber: string, exceptId?: string): Promise<void> {
    const taken = await this.repo.exists({
      where: {
        cardNumber: ILike(escapeLike(cardNumber)),
        ...(exceptId ? { id: Not(exceptId) } : {}),
      },
    });
    if (taken) throw new ConflictException(`Card number ${cardNumber} is already in use`);
  }

  private async freeCardNumber(): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = `HX-${String(randomInt(100_000, 1_000_000))}`;
      const taken = await this.repo.exists({
        where: { cardNumber: ILike(candidate) },
        withDeleted: true,
      });
      if (!taken) return candidate;
    }
    throw new ConflictException('Could not pick a free card number. Try again.');
  }

  private async assertGroupExists(groupId: string | null | undefined): Promise<void> {
    if (!groupId) return;
    await this.groups.findOne(groupId).catch(() => {
      throw new BadRequestException('The selected group does not exist');
    });
  }

  private upsertAccount(patientId: string, input: PatientAccountInput): Promise<unknown> {
    return this.client.put(
      serviceUrl(this.config, 'USER_SERVICE_URL'),
      `/internal/patient-accounts/${patientId}`,
      SERVICE_IDENTITY,
      input,
    );
  }

  private async removeAccount(patientId: string): Promise<void> {
    try {
      await this.client.delete(
        serviceUrl(this.config, 'USER_SERVICE_URL'),
        `/internal/patient-accounts/${patientId}`,
        SERVICE_IDENTITY,
      );
    } catch (error) {
      this.logger.error({ err: error, patientId }, 'Could not remove the patient sign-in account');
    }
  }
}

function accountInput(
  source: Pick<PatientInput, 'email' | 'firstName' | 'lastName'>,
): PatientAccountInput {
  return { email: source.email, firstName: source.firstName, lastName: source.lastName };
}

function normalize(dto: PatientInput): Partial<Patient> {
  return {
    cardNumber: dto.cardNumber,
    firstName: dto.firstName,
    lastName: dto.lastName,
    patronymic: dto.patronymic ?? null,
    dateOfBirth: dto.dateOfBirth,
    gender: dto.gender,
    groupId: dto.groupId ?? null,
    height: dto.height,
    weight: dto.weight,
    address: dto.address,
    phone: dto.phone,
    email: dto.email,
    baselineHeartRate: dto.baselineHeartRate ?? null,
    baselineRespiratoryRate: dto.baselineRespiratoryRate ?? null,
    baselineTidalVolume: dto.baselineTidalVolume ?? null,
  };
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}
