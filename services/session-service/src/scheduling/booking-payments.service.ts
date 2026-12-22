import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, LessThanOrEqual, Not, Repository } from 'typeorm';
import {
  BookingStatus,
  PaymentStatus,
  type CreateBookingInput,
  type PaymentPageDto,
  type PaymentStateAnswer,
  type PaymentStateInput,
} from '@hypoxy/contracts';
import type { AuthUser } from '@hypoxy/nest-common';
import { Booking } from './booking.entity';
import { BookingsService } from './bookings.service';
import { PaymentsClient } from './payments.client';
import { ScheduleService } from './schedule.service';

const NO_PAGE = 'The payment page is not available. The time was not booked. Try again.';
const BATCH = 50;

/**
 * Bookings with online payment. This service decides whether a payment is accepted and whether
 * the money goes back. payment-service moves the money.
 */
@Injectable()
export class BookingPaymentsService {
  private readonly logger = new Logger(BookingPaymentsService.name);

  constructor(
    @InjectRepository(Booking) private readonly repo: Repository<Booking>,
    private readonly bookings: BookingsService,
    private readonly schedule: ScheduleService,
    private readonly payments: PaymentsClient,
  ) {}

  /** For the screens only. `create` does not trust a "no" that means "I could not ask". */
  async onlinePayment(): Promise<boolean> {
    try {
      return await this.payments.onlinePayment();
    } catch {
      return false;
    }
  }

  /** Holds the time and opens the payment page. Without online payment it confirms at once. */
  async create(patient: AuthUser, input: CreateBookingInput): Promise<Booking> {
    const hold = await this.payments.onlinePayment();
    const booking = await this.bookings.create(patient, input, hold);
    if (!hold) return booking;
    try {
      await this.payments.createPage({
        bookingId: booking.id,
        amountCents: booking.priceCents,
        description: await this.describe(booking),
      });
      return booking;
    } catch (error) {
      this.logger.warn({ err: error }, `Booking ${booking.id} got no payment page`);
      // The page may exist all the same. `settle` closes it.
      await this.repo.update(
        { id: booking.id, status: BookingStatus.Held },
        { status: BookingStatus.Expired },
      );
      throw new ServiceUnavailableException(NO_PAGE);
    }
  }

  async cancel(id: string, user: AuthUser, seen?: BookingStatus): Promise<Booking> {
    const booking = await this.bookings.cancel(id, user, seen);
    // The answer does not wait for the provider's success: the job repeats what fails here.
    await this.settle(booking);
    return this.repo.findOneByOrFail({ id });
  }

  async page(id: string, patient: AuthUser): Promise<PaymentPageDto> {
    const booking = await this.own(id, patient);
    if (booking.status !== BookingStatus.Held) {
      throw new ConflictException('This booking does not wait for a payment');
    }
    return this.payments.page(id);
  }

  /** The patient is back from the payment page. The result comes on `payment-state`. */
  async refresh(id: string, patient: AuthUser): Promise<Booking> {
    const booking = await this.own(id, patient);
    if (booking.paymentStatus === null) throw new ConflictException('This booking has no payment');
    await this.payments.refresh(id);
    return this.own(id, patient);
  }

  /** payment-service repeats a message until it gets an answer, so the answer is stored. */
  async applyPaymentState(id: string, input: PaymentStateInput): Promise<PaymentStateAnswer> {
    return this.repo.manager.transaction(async (manager) => {
      const repo = manager.getRepository(Booking);
      const booking = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!booking) throw new NotFoundException('Booking not found');
      booking.paymentStatus = input.status;
      if (input.status !== PaymentStatus.Open) booking.pageOpen = false;

      if (input.status === PaymentStatus.Paid) {
        if (booking.status === BookingStatus.Held) booking.status = BookingStatus.Confirmed;
        booking.paymentAccepted ??=
          booking.status === BookingStatus.Confirmed || booking.status === BookingStatus.Used;
      } else if (input.status !== PaymentStatus.Open && booking.status === BookingStatus.Held) {
        booking.status = BookingStatus.Expired;
      }
      await repo.save(booking);
      return { accepted: booking.paymentAccepted ?? true };
    });
  }

  /** Repeats safely what is not done yet: old holds, open pages and refunds. */
  async runDue(): Promise<void> {
    await this.repo.update(
      { status: BookingStatus.Held, holdExpiresAt: LessThanOrEqual(new Date()) },
      { status: BookingStatus.Expired },
    );
    const due = await this.repo.find({
      where: [
        { pageOpen: true, status: In([BookingStatus.Expired, BookingStatus.Cancelled]) },
        { refundDue: true, refundRequestedAt: IsNull(), paymentStatus: Not(IsNull()) },
      ],
      order: { startsAt: 'ASC' },
      take: BATCH,
    });
    for (const booking of due) await this.settle(booking);
  }

  private async settle(booking: Booking): Promise<void> {
    const { id } = booking;
    try {
      if (booking.pageOpen && booking.status !== BookingStatus.Held) {
        await this.payments.expire(id);
        await this.repo.update({ id }, { pageOpen: false });
        // payment-service sends no message about a page that never opened.
        await this.repo.update(
          { id, paymentStatus: PaymentStatus.Open },
          { paymentStatus: PaymentStatus.Expired },
        );
      }
      if (booking.refundDue && !booking.refundRequestedAt) {
        await this.payments.refund(id);
        await this.repo.update({ id }, { refundRequestedAt: new Date() });
      }
    } catch (error) {
      this.logger.warn({ err: error }, `The payment of booking ${id} waits for another attempt`);
    }
  }

  private async own(id: string, patient: AuthUser): Promise<Booking> {
    // The guard refuses a patient identity without a patient id.
    const booking = await this.repo.findOneBy({ id, patientId: patient.patientId ?? '' });
    if (!booking) throw new NotFoundException('Booking not found');
    return booking;
  }

  /** The provider shows it on the page and in its dashboard: no names. */
  private async describe({ startsAt }: Booking): Promise<string> {
    const { timeZone } = await this.schedule.settings();
    const when = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(startsAt);
    return `Session at the clinic, ${when}`;
  }
}
