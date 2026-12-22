import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  In,
  MoreThan,
  QueryFailedError,
  Repository,
  type EntityManager,
  type FindOptionsWhere,
} from 'typeorm';
import {
  BLOCKING_BOOKING_STATUSES,
  BookingStatus,
  CancelledBy,
  Role,
  SessionStatus,
  type CountDto,
  type CreateBookingInput,
  type DaySlotsDto,
  type PatientDto,
} from '@hypoxy/contracts';
import { ServiceClient, serviceUrl, type AuthUser } from '@hypoxy/nest-common';
import { Session } from '../sessions/session.entity';
import { Booking } from './booking.entity';
import { lockDoctorCalendar } from './doctor-lock';
import { ScheduleService } from './schedule.service';
import { daySlots } from './slots';

const TAKEN = 'This time is already taken. Choose another one.';
const CHANGED = 'The price or the length has changed. Check the new details and book again.';
const ONE_AT_A_TIME =
  'You already have a booking. You can book again after that visit, or when you cancel it.';
const SESSION_RUNNING =
  'Your session is still running. You can book the next one when it has ended.';
const EXCLUSION_VIOLATION = '23P01';

const CANCELLER = {
  [Role.Patient]: CancelledBy.Patient,
  [Role.Doctor]: CancelledBy.Doctor,
  [Role.Admin]: CancelledBy.Admin,
} as const;

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking) private readonly repo: Repository<Booking>,
    private readonly client: ServiceClient,
    private readonly scheduleService: ScheduleService,
    private readonly config: ConfigService,
  ) {}

  /** The times of the patient's own doctor. */
  async slots(patient: AuthUser): Promise<DaySlotsDto[]> {
    const { doctorId } = await this.fetchPatient(patient);
    return this.slotsOf(doctorId);
  }

  async create(patient: AuthUser, input: CreateBookingInput): Promise<Booking> {
    const { id: patientId, doctorId } = await this.fetchPatient(patient);
    return this.book({ patientId, doctorId }, new Date(input.startsAt).toISOString(), input);
  }

  /**
   * Takes the slot that starts at `startsAt`. The caller has checked who the patient is.
   * With `seen`, the slot must still have the end and the price that the patient agreed to.
   */
  async book(
    { patientId, doctorId }: Pick<Booking, 'patientId' | 'doctorId'>,
    startsAt: string,
    seen?: Pick<CreateBookingInput, 'endsAt' | 'priceCents'>,
  ): Promise<Booking> {
    try {
      return await this.repo.manager.transaction(async (manager) => {
        await lockDoctorCalendar(manager, doctorId);
        await this.assertNoOpenVisit(manager, patientId, doctorId);
        const repo = manager.getRepository(Booking);
        const { priceCents } = await this.scheduleService.settings(manager);
        const slot = (await this.slotsOf(doctorId, manager))
          .flatMap((day) => day.slots)
          .find((candidate) => candidate.startsAt === startsAt);
        if (!slot) throw new UnprocessableEntityException('The doctor has no slot at this time');
        if (!slot.available) {
          if (slot.taken) throw new ConflictException(TAKEN);
          throw new UnprocessableEntityException(
            'Book at least 1 hour and at most 14 days before the session',
          );
        }
        const isAsSeen =
          !seen ||
          (seen.priceCents === priceCents && Date.parse(seen.endsAt) === Date.parse(slot.endsAt));
        if (!isAsSeen) throw new ConflictException(CHANGED);
        return repo.save(
          repo.create({
            patientId,
            doctorId,
            startsAt: new Date(slot.startsAt),
            endsAt: new Date(slot.endsAt),
            priceCents,
            status: BookingStatus.Confirmed,
            cancelledBy: null,
            sessionId: null,
          }),
        );
      });
    } catch (error) {
      if (isExclusionViolation(error)) throw new ConflictException(TAKEN);
      throw error;
    }
  }

  /**
   * A patient has one open visit with a doctor: the next booking waits until the last one is
   * completed, cancelled or missed. The doctor's calendar lock makes this safe for two requests
   * at once. Bookings are read first: a start moves the visit from a booking to a session.
   */
  private async assertNoOpenVisit(
    manager: EntityManager,
    patientId: string,
    doctorId: string,
  ): Promise<void> {
    const hasBooking = await manager.getRepository(Booking).exists({
      where: {
        patientId,
        doctorId,
        status: In([BookingStatus.Held, BookingStatus.Confirmed]),
        endsAt: MoreThan(new Date()),
      },
    });
    if (hasBooking) throw new ConflictException(ONE_AT_A_TIME);
    const hasSession = await manager
      .getRepository(Session)
      .exists({ where: { patientId, doctorId, status: SessionStatus.Active } });
    if (hasSession) throw new ConflictException(SESSION_RUNNING);
  }

  list(user: AuthUser): Promise<Booking[]> {
    return this.repo.find({ where: ownedBy(user), order: { startsAt: 'DESC' } });
  }

  async cancel(id: string, user: AuthUser): Promise<Booking> {
    return this.repo.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Booking);
      // The lock lets either this cancellation or a session start win, never both.
      const booking = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!booking || !canSee(booking, user)) throw new NotFoundException('Booking not found');
      if (booking.status !== BookingStatus.Held && booking.status !== BookingStatus.Confirmed) {
        throw new ConflictException('This booking can no longer be cancelled');
      }
      const deadline = user.role === Role.Patient ? booking.startsAt : booking.endsAt;
      if (Date.now() >= deadline.getTime()) {
        throw new ConflictException('It is too late to cancel this booking');
      }
      booking.status = BookingStatus.Cancelled;
      booking.cancelledBy = user.role === Role.Service ? CancelledBy.Admin : CANCELLER[user.role];
      return repo.save(booking);
    });
  }

  async countUpcomingForPatient(patientId: string): Promise<CountDto> {
    const count = await this.repo.count({
      where: {
        patientId,
        status: In([BookingStatus.Held, BookingStatus.Confirmed]),
        endsAt: MoreThan(new Date()),
      },
    });
    return { count };
  }

  /** Inside a transaction, pass its `manager`. */
  async slotsOf(
    doctorId: string,
    manager: EntityManager = this.repo.manager,
  ): Promise<DaySlotsDto[]> {
    const now = new Date();
    const { slotMinutes, timeZone } = await this.scheduleService.settings(manager);
    const schedule = await this.scheduleService.schedule(doctorId, manager);
    const busy = await manager.getRepository(Booking).find({
      where: { doctorId, status: In([...BLOCKING_BOOKING_STATUSES]), endsAt: MoreThan(now) },
    });
    return daySlots({ now, timeZone, slotMinutes, schedule, busy });
  }

  /** Asks as the patient, because the internal route also returns deleted patients. */
  private fetchPatient(user: AuthUser): Promise<PatientDto> {
    return this.client.get<PatientDto>(
      serviceUrl(this.config, 'PATIENT_SERVICE_URL'),
      `/patients/${user.patientId ?? ''}`,
      user,
    );
  }
}

/** The bookings a user may see. An administrator sees all. */
function ownedBy(user: AuthUser): FindOptionsWhere<Booking> {
  switch (user.role) {
    case Role.Patient:
      // The guard refuses a patient identity without a patient id.
      return { patientId: user.patientId ?? '' };
    case Role.Doctor:
      return { doctorId: user.id };
    case Role.Admin:
    case Role.Service:
      return {};
  }
}

function canSee(booking: Booking, user: AuthUser): boolean {
  if (user.role === Role.Patient) return booking.patientId === user.patientId;
  if (user.role === Role.Doctor) return booking.doctorId === user.id;
  return true;
}

function isExclusionViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === EXCLUSION_VIOLATION
  );
}
