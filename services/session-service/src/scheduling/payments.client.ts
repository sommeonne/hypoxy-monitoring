import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CreatePaymentInput, PaymentConfigDto, PaymentPageDto } from '@hypoxy/contracts';
import { SERVICE_IDENTITY, ServiceClient, serviceUrl } from '@hypoxy/nest-common';

const KEEP_ANSWER_MS = 60_000;
/** payment-service tries three times. The gateway stops waiting after 30 seconds. */
const CREATE_TIMEOUT_MS = 25_000;
const PROVIDER_TIMEOUT_MS = 15_000;

/** The calls to payment-service. */
@Injectable()
export class PaymentsClient {
  private readonly url: string;
  private known: { onlinePayment: boolean; until: number } | null = null;

  constructor(
    private readonly client: ServiceClient,
    config: ConfigService,
  ) {
    this.url = serviceUrl(config, 'PAYMENT_SERVICE_URL');
  }

  /** Fails when nobody can say it: a guess of "no" would give a session away for free. */
  async onlinePayment(): Promise<boolean> {
    if (this.known && Date.now() < this.known.until) return this.known.onlinePayment;
    try {
      const { onlinePayment } = await this.client.get<PaymentConfigDto>(
        this.url,
        '/internal/payments/config',
        SERVICE_IDENTITY,
      );
      this.known = { onlinePayment, until: Date.now() + KEEP_ANSWER_MS };
      return onlinePayment;
    } catch {
      if (this.known) return this.known.onlinePayment;
      throw new ServiceUnavailableException('Booking is not available right now. Try again soon.');
    }
  }

  createPage(input: CreatePaymentInput): Promise<PaymentPageDto> {
    return this.client.post<PaymentPageDto>(
      this.url,
      '/internal/payments',
      SERVICE_IDENTITY,
      input,
      CREATE_TIMEOUT_MS,
    );
  }

  page(bookingId: string): Promise<PaymentPageDto> {
    return this.client.get<PaymentPageDto>(
      this.url,
      `/internal/payments/${bookingId}/page`,
      SERVICE_IDENTITY,
    );
  }

  refresh(bookingId: string): Promise<void> {
    return this.command(bookingId, 'refresh');
  }

  expire(bookingId: string): Promise<void> {
    return this.command(bookingId, 'expire');
  }

  refund(bookingId: string): Promise<void> {
    return this.command(bookingId, 'refund');
  }

  private command(bookingId: string, name: 'refresh' | 'expire' | 'refund'): Promise<void> {
    return this.client.post<undefined>(
      this.url,
      `/internal/payments/${bookingId}/${name}`,
      SERVICE_IDENTITY,
      undefined,
      PROVIDER_TIMEOUT_MS,
    );
  }
}
