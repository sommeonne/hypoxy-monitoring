import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import {
  Role,
  UserRole,
  type CountDto,
  type PatientDto,
  type CreateStaffUserInput,
  type PatientAccountInput,
  type StaffRole,
  type UpdateStaffUserInput,
} from '@hypoxy/contracts';
import { SERVICE_IDENTITY, ServiceClient, serviceUrl, type AuthUser } from '@hypoxy/nest-common';
import { User } from './user.entity';
import { SpecializationsService } from '../specializations/specializations.service';

export interface GoogleProfile {
  googleId: string;
  email: string;
  firstName: string;
  lastName: string;
}

const STAFF_ROLES: StaffRole[] = [UserRole.Admin, UserRole.Doctor];

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    private readonly specializations: SpecializationsService,
    private readonly client: ServiceClient,
    private readonly config: ConfigService,
  ) {}

  /** Creates the first administrator from ADMIN_EMAIL, so a fresh install can be managed. */
  async onApplicationBootstrap(): Promise<void> {
    const email = this.config.get<string>('ADMIN_EMAIL')?.trim().toLowerCase();
    if (!email) return;
    const existing = await this.findByEmail(email);
    if (existing) return;
    await this.repo.save(
      this.repo.create({ email, firstName: 'Admin', lastName: '', role: UserRole.Admin }),
    );
    this.logger.log(`Created the first administrator for ${email}`);
  }

  findStaff(role?: StaffRole): Promise<User[]> {
    return this.repo.find({
      where: { role: role ?? In(STAFF_ROLES) },
      order: { lastName: 'ASC', firstName: 'ASC' },
    });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.repo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email: email.trim().toLowerCase() } });
  }

  async findDoctor(id: string): Promise<User> {
    const user = await this.repo.findOne({ where: { id, role: UserRole.Doctor } });
    if (!user) throw new NotFoundException('Doctor not found');
    return user;
  }

  /** Every doctor, for patients who choose one when they register. */
  findDoctors(): Promise<User[]> {
    return this.repo.find({
      where: { role: UserRole.Doctor },
      order: { lastName: 'ASC', firstName: 'ASC' },
    });
  }

  findPatientAccount(patientId: string): Promise<User | null> {
    return this.repo.findOne({ where: { patientId, role: UserRole.Patient } });
  }

  /** Links a Google account, so the next sign-in finds this account by its Google id. */
  linkGoogle(user: User, googleId: string): Promise<User> {
    user.googleId = googleId;
    return this.repo.save(user);
  }

  /** A doctor can read any doctor's profile; a patient only their own doctor's. */
  async findDoctorFor(id: string, caller: AuthUser): Promise<User> {
    if (caller.role === Role.Patient) {
      const patient = await this.client.get<PatientDto>(
        serviceUrl(this.config, 'PATIENT_SERVICE_URL'),
        `/internal/patients/${caller.patientId ?? ''}`,
        SERVICE_IDENTITY,
      );
      if (patient.doctorId !== id) throw new NotFoundException('Doctor not found');
    }
    return this.findDoctor(id);
  }

  async createStaff(dto: CreateStaffUserInput): Promise<User> {
    await this.assertEmailFree(dto.email);
    const user = this.repo.create({
      email: dto.email,
      firstName: dto.firstName,
      lastName: dto.lastName,
      role: dto.role,
      specialization:
        dto.role === UserRole.Doctor && dto.specializationId
          ? await this.specializations.findOne(dto.specializationId)
          : null,
    });
    return this.repo.save(user);
  }

  async updateStaff(id: string, dto: UpdateStaffUserInput): Promise<User> {
    const user = await this.findStaffUser(id);
    if (dto.email !== undefined && dto.email !== user.email) {
      await this.assertEmailFree(dto.email, user.id);
      user.email = dto.email;
      // The Google account is linked by email on the next sign-in.
      user.googleId = null;
    }
    if (dto.firstName !== undefined) user.firstName = dto.firstName;
    if (dto.lastName !== undefined) user.lastName = dto.lastName;
    if (dto.specializationId !== undefined) {
      user.specialization =
        dto.specializationId === null || user.role !== UserRole.Doctor
          ? null
          : await this.specializations.findOne(dto.specializationId);
    }
    return this.repo.save(user);
  }

  async removeStaff(id: string, actor: AuthUser): Promise<void> {
    if (id === actor.id) throw new BadRequestException('You cannot delete your own account');
    const user = await this.findStaffUser(id);
    if (user.role === UserRole.Admin) {
      const admins = await this.repo.count({ where: { role: UserRole.Admin } });
      if (admins <= 1) throw new BadRequestException('The last administrator cannot be deleted');
    }
    if (user.role === UserRole.Doctor) {
      const { count } = await this.client.get<CountDto>(
        serviceUrl(this.config, 'PATIENT_SERVICE_URL'),
        `/internal/doctors/${user.id}/patients/count`,
        SERVICE_IDENTITY,
      );
      if (count > 0) {
        throw new ConflictException(
          `This doctor still has ${count} patient${count === 1 ? '' : 's'}. Delete them on the Patients page first.`,
        );
      }
    }
    await this.repo.remove(user);
  }

  /** Creates or updates the sign-in account of a patient. Called by patient-service. */
  async upsertPatientAccount(patientId: string, input: PatientAccountInput): Promise<User> {
    const account = await this.repo.findOne({ where: { patientId } });
    await this.assertEmailFree(input.email, account?.id);
    if (account) {
      if (account.email !== input.email) account.googleId = null;
      account.email = input.email;
      account.firstName = input.firstName;
      account.lastName = input.lastName;
      return this.repo.save(account);
    }
    return this.repo.save(
      this.repo.create({
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        role: UserRole.Patient,
        patientId,
      }),
    );
  }

  async removePatientAccount(patientId: string): Promise<void> {
    await this.repo.delete({ patientId });
  }

  /** Signs in an existing account with Google. Unknown emails get no account. */
  async signInWithGoogle(profile: GoogleProfile): Promise<User | null> {
    const email = profile.email.trim().toLowerCase();
    let user = await this.repo.findOne({ where: { googleId: profile.googleId } });
    if (user && user.email !== email) {
      // The account email was changed by an admin or a doctor: the old Google link is stale.
      user = null;
    }
    user ??= await this.findByEmail(email);
    if (!user) return null;
    user.googleId = profile.googleId;
    if (user.role !== UserRole.Patient) {
      if (!user.firstName || user.firstName === 'Admin')
        user.firstName = profile.firstName || user.firstName;
      if (!user.lastName) user.lastName = profile.lastName;
    }
    return this.repo.save(user);
  }

  private async findStaffUser(id: string): Promise<User> {
    const user = await this.repo.findOne({ where: { id, role: In(STAFF_ROLES) } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async assertEmailFree(email: string, exceptUserId?: string): Promise<void> {
    const taken = await this.repo.findOne({
      where: { email, ...(exceptUserId ? { id: Not(exceptUserId) } : {}) },
    });
    if (!taken) return;
    const owner = taken.role === UserRole.Patient ? 'a patient' : 'another staff member';
    throw new ConflictException(`The email ${email} already belongs to ${owner}`);
  }
}
