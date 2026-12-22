import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { BookingPaymentsService } from './booking-payments.service';

const EVERY_MS = 10_000;

@Injectable()
export class BookingPaymentsJob implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(BookingPaymentsJob.name);
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(private readonly payments: BookingPaymentsService) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), EVERY_MS);
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.payments.runDue();
    } catch (error) {
      this.logger.error({ err: error }, 'Could not work on holds and refunds');
    } finally {
      this.running = false;
    }
  }
}
