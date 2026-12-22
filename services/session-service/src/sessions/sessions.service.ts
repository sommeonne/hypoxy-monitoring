import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import {
  BookingStatus,
  REDIS_CHANNELS,
  Role,
  SessionStatus,
  activeSessionKey,
  hasBaselineVitals,
  isDemoMode,
  startWindow,
  type ActiveSessionPointer,
  type ConclusionDto,
  type CountDto,
  type PatientDto,
  type SessionStatsDto,
  type StartSessionInput,
} from '@hypoxy/contracts';
import {
  RedisService,
  SERVICE_IDENTITY,
  ServiceClient,
  serviceUrl,
  type AuthUser,
} from '@hypoxy/nest-common';
import { Booking } from '../scheduling/booking.entity';
import { Session, toSessionDto } from './session.entity';
import { EMPTY_STATS, buildConcludeInput, buildSummary } from './session-summary';

/** Largest delay `setTimeout` accepts. Longer sessions are re-armed when the timer fires. */
const MAX_TIMER_MS = 2 ** 31 - 1;

@Injectable()
export class SessionsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(SessionsService.name);
  private readonly timers = new Map<string, NodeJS.Timeout>();
  /** Ends in progress. A second caller (the timer or a click) gets the same result. */
  private readonly ending = new Map<string, Promise<Session>>();

  constructor(
    @InjectRepository(Session) private readonly repo: Repository<Session>,
    private readonly redis: RedisService,
    private readonly client: ServiceClient,
    private readonly config: ConfigService,
  ) {}

  /** Re-arms auto-end timers and the device routing keys after a restart. */
  async onApplicationBootstrap(): Promise<void> {
    const active = await this.repo.find({ where: { status: SessionStatus.Active } });
    for (const session of active) {
      await this.redis.setJson(activeSessionKey(session.doctorId), pointerOf(session));
      this.scheduleAutoEnd(session);
    }
    if (active.length > 0) this.logger.log(`Restored ${active.length} live session(s)`);
  }

  onApplicationShutdown(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  /** Starts the session of a booking. The booking can be used once. */
  async start(doctor: AuthUser, input: StartSessionInput): Promise<Session> {
    const booking = await this.repo.manager
      .getRepository(Booking)
      .findOne({ where: { id: input.bookingId } });
    if (booking?.doctorId !== doctor.id) throw new NotFoundException('Booking not found');
    this.assertCanStart(booking);

    // As the doctor, not as a service: the internal route also returns deleted patients.
    const patient = await this.client.get<PatientDto>(
      this.url('PATIENT_SERVICE_URL'),
      `/patients/${booking.patientId}`,
      doctor,
    );
    if (patient.doctorId !== doctor.id) throw new NotFoundException('Patient not found');
    if (!hasBaselineVitals(patient)) {
      throw new UnprocessableEntityException(
        'Add the patient’s baseline vitals before you start a session',
      );
    }

    if (await this.repo.exists({ where: { doctorId: doctor.id, status: SessionStatus.Active } })) {
      throw new ConflictException(
        'You already have a live session. End it before you start a new one.',
      );
    }
    if (
      await this.repo.exists({ where: { patientId: patient.id, status: SessionStatus.Active } })
    ) {
      throw new ConflictException('This patient already has a live session');
    }

    let session: Session;
    try {
      session = await this.repo.manager.transaction(async (manager) => {
        const bookings = manager.getRepository(Booking);
        // Locked and checked again: it can be cancelled or used since the first read.
        const locked = await bookings.findOne({
          where: { id: booking.id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!locked) throw new NotFoundException('Booking not found');
        this.assertCanStart(locked);
        const sessions = manager.getRepository(Session);
        const saved = await sessions.save(
          sessions.create({
            bookingId: locked.id,
            patientId: patient.id,
            doctorId: doctor.id,
            status: SessionStatus.Active,
            startedAt: new Date(),
            o2Percentage: input.o2Percentage,
            plannedDurationSeconds: input.plannedDurationSeconds ?? null,
          }),
        );
        locked.status = BookingStatus.Used;
        locked.sessionId = saved.id;
        await bookings.save(locked);
        return saved;
      });
    } catch (error) {
      // Two starts at the same moment: the partial unique index lets only one through.
      if (isUniqueViolation(error)) throw new ConflictException('A live session already exists');
      throw error;
    }

    await this.redis.setJson(activeSessionKey(doctor.id), pointerOf(session));
    this.scheduleAutoEnd(session);
    await this.redis.publish(REDIS_CHANNELS.sessions, toSessionDto(session));
    return session;
  }

  private assertCanStart(booking: Booking): void {
    if (booking.status !== BookingStatus.Confirmed) {
      throw new ConflictException(
        booking.status === BookingStatus.Used
          ? 'A session already started from this booking'
          : 'This booking is not confirmed',
      );
    }
    const { from, until } = startWindow(booking, {
      demo: isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') }),
    });
    if (from && Date.now() < from.getTime()) {
      throw new UnprocessableEntityException(
        'A session can start at most 15 minutes before the booked time',
      );
    }
    if (Date.now() >= until.getTime()) {
      throw new UnprocessableEntityException('The booked time has passed');
    }
  }

  /** Ends a live session once, even when the timer and the doctor end it at the same time. */
  async end(id: string, actor: AuthUser): Promise<Session> {
    const session = await this.findAccessible(id, actor);
    const pending = this.ending.get(id);
    if (pending) return pending;
    if (session.status !== SessionStatus.Active) {
      throw new ConflictException('This session has already ended');
    }
    const promise = this.complete(session).finally(() => this.ending.delete(id));
    this.ending.set(id, promise);
    return promise;
  }

  async findAccessible(id: string, user: AuthUser): Promise<Session> {
    const session = await this.repo.findOne({ where: { id } });
    const allowed =
      session !== null &&
      (user.role === Role.Service ||
        (user.role === Role.Doctor && session.doctorId === user.id) ||
        (user.role === Role.Patient && session.patientId === user.patientId));
    if (!allowed) throw new NotFoundException('Session not found');
    return session;
  }

  /** Sessions of one patient: for their doctor, or for the patient themself. */
  findForPatient(patientId: string, user: AuthUser): Promise<Session[]> {
    if (user.role === Role.Patient) {
      if (user.patientId !== patientId) throw new NotFoundException('Patient not found');
      return this.repo.find({ where: { patientId }, order: { startedAt: 'DESC' } });
    }
    return this.repo.find({
      where: { patientId, doctorId: user.id },
      order: { startedAt: 'DESC' },
    });
  }

  findMine(patient: AuthUser): Promise<Session[]> {
    if (!patient.patientId) return Promise.resolve([]);
    return this.repo.find({
      where: { patientId: patient.patientId },
      order: { startedAt: 'DESC' },
    });
  }

  findActive(doctor: AuthUser): Promise<Session[]> {
    return this.repo.find({ where: { doctorId: doctor.id, status: SessionStatus.Active } });
  }

  async updateNotes(id: string, doctor: AuthUser, notes: string | null): Promise<Session> {
    const session = await this.findAccessible(id, doctor);
    session.notes = notes;
    const saved = await this.repo.save(session);
    await this.redis.publish(REDIS_CHANNELS.sessions, toSessionDto(saved));
    return saved;
  }

  async countActiveForPatient(patientId: string): Promise<CountDto> {
    return { count: await this.repo.count({ where: { patientId, status: SessionStatus.Active } }) };
  }

  private async complete(session: Session): Promise<Session> {
    this.clearTimer(session.id);
    const sessionPath = `/internal/sessions/${session.id}`;
    const [stats, alerts, patient] = await Promise.all([
      this.fetchOr<SessionStatsDto>(
        this.url('DEVICE_SERVICE_URL'),
        `${sessionPath}/stats`,
        EMPTY_STATS,
      ),
      this.fetchOr<CountDto>(this.url('ALERT_SERVICE_URL'), `${sessionPath}/alerts/count`, {
        count: 0,
      }),
      this.fetchOr<PatientDto | null>(
        this.url('PATIENT_SERVICE_URL'),
        `/internal/patients/${session.patientId}`,
        null,
      ),
    ]);

    let conclusion: string | null = null;
    if (stats.totalMeasurements > 0) {
      try {
        const result = await this.client.post<ConclusionDto>(
          this.url('ANALYSIS_SERVICE_URL'),
          '/internal/conclude',
          SERVICE_IDENTITY,
          buildConcludeInput(stats, session.o2Percentage, patient),
        );
        conclusion = result.conclusion;
      } catch (error) {
        this.logger.warn(
          { err: error, sessionId: session.id },
          'No conclusion: analysis-service failed',
        );
      }
    }

    const endedAt = new Date();
    session.status = SessionStatus.Completed;
    session.endedAt = endedAt;
    session.summary = buildSummary(stats, alerts.count, session.startedAt, endedAt);
    session.conclusion = conclusion;
    const saved = await this.repo.save(session);

    const pointer = await this.redis.getJson<ActiveSessionPointer>(
      activeSessionKey(session.doctorId),
    );
    if (pointer?.sessionId === session.id)
      await this.redis.delete(activeSessionKey(session.doctorId));
    await this.redis.publish(REDIS_CHANNELS.sessions, toSessionDto(saved));
    return saved;
  }

  private scheduleAutoEnd(session: Session): void {
    if (!session.plannedDurationSeconds) return;
    this.clearTimer(session.id);
    const endsAt = session.startedAt.getTime() + session.plannedDurationSeconds * 1000;
    const delay = endsAt - Date.now();
    const fire = (): void => {
      this.timers.delete(session.id);
      if (Date.now() < endsAt) {
        this.scheduleAutoEnd(session);
        return;
      }
      this.end(session.id, SERVICE_IDENTITY).catch((error: unknown) => {
        if (error instanceof ConflictException) return;
        this.logger.error({ err: error, sessionId: session.id }, 'Auto-end failed');
      });
    };
    if (delay <= 0) {
      fire();
      return;
    }
    this.timers.set(session.id, setTimeout(fire, Math.min(delay, MAX_TIMER_MS)));
  }

  private clearTimer(id: string): void {
    const timer = this.timers.get(id);
    if (timer) clearTimeout(timer);
    this.timers.delete(id);
  }

  private async fetchOr<T>(baseUrl: string, path: string, fallback: T): Promise<T> {
    try {
      return await this.client.get<T>(baseUrl, path, SERVICE_IDENTITY);
    } catch (error) {
      this.logger.warn(
        { err: error, path },
        'Upstream call failed while ending a session; using a fallback',
      );
      return fallback;
    }
  }

  private url(key: Parameters<typeof serviceUrl>[1]): string {
    return serviceUrl(this.config, key);
  }
}

function pointerOf(session: Session): ActiveSessionPointer {
  return { sessionId: session.id, doctorId: session.doctorId, patientId: session.patientId };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505'
  );
}
