import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import {
  PAGE_MS,
  PAYMENT_CURRENCY,
  PaymentStatus,
  type CreatePaymentInput,
  type PaymentPageDto,
} from '@hypoxy/contracts';
import type Stripe from 'stripe';
import { failureKind } from '../provider/provider-error';
import { ProviderService } from '../provider/provider.service';
import { changeStatus, startRefund } from './changes';
import { InstallationService } from './installation.service';
import { Payment } from './payment.entity';

const MAX_ATTEMPTS = 3;
/** The gateway gives up after 30 seconds, and the page must still live at least 30 minutes. */
const LAST_ATTEMPT_AFTER_MS = 14_000;
const NO_PAGE = 'The payment page is not available';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly frontendUrl: string;

  constructor(
    @InjectRepository(Payment) private readonly repo: Repository<Payment>,
    private readonly provider: ProviderService,
    private readonly installation: InstallationService,
    config: ConfigService,
  ) {
    this.frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost');
  }

  /** The page for a new booking. A repeat for the same booking gets the same page. */
  async create(input: CreatePaymentInput): Promise<PaymentPageDto> {
    const known = await this.repo.findOneBy({ bookingId: input.bookingId });
    if (known) return openPage(known);
    const active = await this.activeProvider();

    const id = randomUUID();
    const expiresAt = new Date(Date.now() + PAGE_MS);
    const metadata = { paymentId: id, installationId: await this.installation.id() };
    const payment = this.repo.create({
      id,
      bookingId: input.bookingId,
      ...active,
      status: PaymentStatus.Open,
      amountCents: input.amountCents,
      currency: PAYMENT_CURRENCY,
      idempotencyKey: `checkout:${id}`,
      request: {
        mode: 'payment',
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: PAYMENT_CURRENCY,
              unit_amount: input.amountCents,
              product_data: { name: input.description },
            },
          },
        ],
        allowed_payment_method_types: ['card'],
        // The patient pays the price in euros, not a converted one.
        adaptive_pricing: { enabled: false },
        expires_at: Math.floor(expiresAt.getTime() / 1000),
        success_url: `${this.frontendUrl}/me/bookings/${input.bookingId}/payment`,
        cancel_url: `${this.frontendUrl}/me/bookings`,
        metadata,
        payment_intent_data: { metadata },
      },
      sessionId: null,
      pageUrl: null,
      paymentIntentId: null,
      paidCents: 0,
      needsReview: false,
      expiresAt,
    });
    await this.repo.insert(payment);

    const session = await this.openSession(payment);
    if (!session) {
      // Nobody can see a page that may exist. The recovery job finds it and closes it.
      await this.repo.update({ id, status: PaymentStatus.Open }, { status: PaymentStatus.Expired });
      throw new ServiceUnavailableException(NO_PAGE);
    }
    await this.repo.update({ id }, { sessionId: session.id, pageUrl: session.url });
    // The booking can be cancelled while the provider makes the page.
    const saved = await this.repo.findOneByOrFail({ id });
    if (saved.status !== PaymentStatus.Open) await this.closeSession(session.id);
    return openPage(saved);
  }

  async page(bookingId: string): Promise<PaymentPageDto> {
    return openPage(await this.find(bookingId));
  }

  /** The patient came back from the page, perhaps before the webhook. */
  async refresh(bookingId: string): Promise<void> {
    const payment = await this.find(bookingId);
    if (payment.sessionId) await this.reachable(this.syncSession(payment.sessionId));
  }

  /** Closes the page. When the patient has just paid, the payment is applied instead. */
  async expire(bookingId: string): Promise<void> {
    const payment = await this.repo.findOneBy({ bookingId });
    if (payment?.status !== PaymentStatus.Open) return;
    if (payment.sessionId) {
      await this.reachable(this.closeSession(payment.sessionId));
      return;
    }
    await this.repo.update(
      { id: payment.id, sessionId: IsNull(), status: PaymentStatus.Open },
      { status: PaymentStatus.Expired },
    );
  }

  async closeSession(sessionId: string): Promise<void> {
    try {
      await this.applySession(await this.provider.expireSession(sessionId));
    } catch (error) {
      if (failureKind(error) !== 'refused') throw error;
      // It is complete or expired already.
      await this.syncSession(sessionId);
    }
  }

  /** Reads the session at the provider and applies it. Events can be old; this is not. */
  async syncSession(sessionId: string): Promise<void> {
    await this.applySession(await this.provider.session(sessionId));
  }

  /** Links a session that the provider made although we got no answer. */
  async adopt(payment: Payment, session: Stripe.Checkout.Session): Promise<void> {
    await this.repo.update({ id: payment.id, sessionId: IsNull() }, { sessionId: session.id });
    if (session.status === 'open') await this.closeSession(session.id);
    else await this.applySession(session);
  }

  /** Safe to run many times and at the same moment: the row lock lets one change win. */
  private async applySession(session: Stripe.Checkout.Session): Promise<void> {
    await this.repo.manager.transaction(async (manager) => {
      const payment = await manager
        .getRepository(Payment)
        .findOne({ where: { sessionId: session.id }, lock: { mode: 'pessimistic_write' } });
      // An event can arrive before the session id is saved. The caller tries again.
      if (!payment) throw new NotFoundException(`No payment for ${session.id}`);

      if (session.status === 'expired') {
        if (payment.status === PaymentStatus.Open) {
          await changeStatus(manager, payment, PaymentStatus.Expired);
        }
        return;
      }
      const isNew =
        payment.status === PaymentStatus.Open || payment.status === PaymentStatus.Expired;
      if (session.status !== 'complete' || session.payment_status !== 'paid' || !isNew) return;

      payment.paidCents = session.amount_total ?? 0;
      payment.paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : (session.payment_intent?.id ?? null);
      payment.needsReview =
        payment.paidCents !== payment.amountCents || session.currency !== payment.currency;
      if (payment.needsReview) {
        this.logger.error(`Payment ${payment.id} has a wrong amount or currency: refunding it`);
        await startRefund(manager, payment);
      } else {
        await changeStatus(manager, payment, PaymentStatus.Paid);
      }
    });
  }

  /** Null when there is no page to show. */
  private async openSession(payment: Payment): Promise<Stripe.Checkout.Session | null> {
    const startedAt = Date.now();
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.provider.createSession(payment.request, payment.idempotencyKey);
      } catch (error) {
        const kind = failureKind(error);
        this.logger.warn({ err: error }, `No payment page (attempt ${String(attempt)}, ${kind})`);
        const canRepeat =
          kind === 'retry' &&
          attempt < MAX_ATTEMPTS &&
          Date.now() - startedAt < LAST_ATTEMPT_AFTER_MS;
        if (!canRepeat) return null;
      }
    }
  }

  private async activeProvider(): Promise<Pick<Payment, 'provider' | 'accountId'>> {
    if (!this.provider.enabled) throw new ConflictException('Online payment is off');
    const active = await this.reachable(this.provider.active());
    if (!active) throw new ConflictException('Online payment is off');
    return active;
  }

  private async find(bookingId: string): Promise<Payment> {
    const payment = await this.repo.findOneBy({ bookingId });
    if (!payment) throw new NotFoundException('This booking has no payment');
    return payment;
  }

  /** A provider failure is our 503, not a 500. */
  private async reachable<T>(call: Promise<T>): Promise<T> {
    try {
      return await call;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      const kind = failureKind(error);
      this.logger.warn({ err: error }, `The payment provider did not help (${kind})`);
      throw new ServiceUnavailableException('The payment provider is not available');
    }
  }
}

function openPage({ status, pageUrl }: Payment): PaymentPageDto {
  if (status !== PaymentStatus.Open || !pageUrl) {
    throw new ConflictException('This payment page is closed');
  }
  return { url: pageUrl };
}
