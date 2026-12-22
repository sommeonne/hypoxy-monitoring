import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  RegistrationMode,
  type DoctorOptionDto,
  type PatientDto,
  type RegisterPatientInput,
  type RegistrationTicketDto,
  type SelfRegisteredPatientInput,
  type TokenResponse,
} from '@hypoxy/contracts';
import { SERVICE_IDENTITY, ServiceClient, serviceUrl } from '@hypoxy/nest-common';
import { UsersService, type GoogleProfile } from '../users/users.service';
import { AuthService } from './auth.service';
import { ExpiringStore } from './expiring-store';
import { registrationMode } from './registration-mode';

/** Long enough to fill in the form, short enough that a leaked link soon stops working. */
const TICKET_TTL_MS = 30 * 60_000;
const MAX_PENDING_TICKETS = 1000;

/**
 * Patients who register by themselves. With Google sign-in on, registration starts with a
 * Google account that has no account here yet: the callback stores its verified profile
 * behind a ticket, and the form sends the ticket back.
 */
@Injectable()
export class RegistrationService {
  private readonly logger = new Logger(RegistrationService.name);
  private readonly tickets = new ExpiringStore<GoogleProfile>(TICKET_TTL_MS, MAX_PENDING_TICKETS);

  constructor(
    private readonly users: UsersService,
    private readonly auth: AuthService,
    private readonly client: ServiceClient,
    private readonly config: ConfigService,
  ) {}

  mode(): RegistrationMode {
    return registrationMode(this.config);
  }

  /** Returns null when too many registrations are pending. */
  createTicket(profile: GoogleProfile, now = Date.now()): string | null {
    return this.tickets.add({ ...profile, email: profile.email.trim().toLowerCase() }, now);
  }

  readTicket(ticket: string, now = Date.now()): RegistrationTicketDto {
    const profile = this.tickets.get(ticket, now);
    if (!profile) throw expiredTicket();
    return { email: profile.email, firstName: profile.firstName, lastName: profile.lastName };
  }

  async doctorOptions(): Promise<DoctorOptionDto[]> {
    this.assertOpen();
    const doctors = await this.users.findDoctors();
    return doctors.map((doctor) => ({
      id: doctor.id,
      firstName: doctor.firstName,
      lastName: doctor.lastName,
      specialization: doctor.specialization?.name ?? null,
    }));
  }

  async register(dto: RegisterPatientInput, now = Date.now()): Promise<TokenResponse> {
    this.assertOpen();
    let googleId: string | null = null;
    if (this.mode() === RegistrationMode.Google) {
      const profile = dto.ticket ? this.tickets.get(dto.ticket, now) : null;
      if (!profile) throw expiredTicket();
      if (profile.email !== dto.email) {
        throw new BadRequestException('Register with the email of your Google account');
      }
      googleId = profile.googleId;
    }

    await this.users.findDoctor(dto.doctorId).catch(() => {
      throw new BadRequestException('Choose a doctor from the list');
    });
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('An account with this email already exists. Sign in instead.');
    }

    const { doctorId, ticket, ...profile } = dto;
    const input: SelfRegisteredPatientInput = { ...profile, doctorId };
    const patient = await this.client.post<PatientDto>(
      serviceUrl(this.config, 'PATIENT_SERVICE_URL'),
      '/internal/patients',
      SERVICE_IDENTITY,
      input,
    );
    let account = await this.users.findPatientAccount(patient.id);
    if (!account) {
      this.logger.error({ patientId: patient.id }, 'The new patient has no sign-in account');
      throw new ServiceUnavailableException('Registration did not finish. Try again later.');
    }
    if (googleId) account = await this.users.linkGoogle(account, googleId);
    if (ticket) this.tickets.delete(ticket);
    this.logger.log({ patientId: patient.id, doctorId }, 'A patient registered');
    return this.auth.signToken(account);
  }

  private assertOpen(): void {
    if (this.mode() === RegistrationMode.Closed) {
      throw new NotFoundException('Registration is turned off on this server');
    }
  }
}

function expiredTicket(): UnauthorizedException {
  return new UnauthorizedException(
    'The registration link has expired. Continue with Google again.',
  );
}
