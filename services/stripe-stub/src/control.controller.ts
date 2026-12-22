import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { clearFaults, FAULT_EFFECTS, FAULT_ROUTES, planFault } from './faults';
import type { StoredEvent, StubRefund, StubSession } from './model';
import { Store } from './store';
import { StubService } from './stub.service';
import { StripeError } from './stripe-error';
import { WebhookSender } from './webhook-sender';

const nextCall = z.strictObject({
  route: z.enum(FAULT_ROUTES),
  effect: z.enum(FAULT_EFFECTS),
  times: z.number().int().min(1).max(20).default(1),
});
const sendMode = z.strictObject({ mode: z.enum(['normal', 'drop', 'hold']) });
const releaseOrder = z.strictObject({ order: z.enum(['sent', 'reversed']).default('sent') });
const payment = z.strictObject({ amount: z.number().int().positive().optional() });
const nextRefund = z.strictObject({ result: z.enum(['succeeded', 'pending', 'failed']) });
const settlement = z.strictObject({ status: z.enum(['succeeded', 'failed']) });

/** For tests, on localhost only: causes what is hard to cause at Stripe. */
@ApiTags('control')
@Controller('control')
export class ControlController {
  constructor(
    private readonly stub: StubService,
    private readonly store: Store,
    private readonly webhooks: WebhookSender,
  ) {}

  /** The next calls of payment-service on this route fail. */
  @Post('next-call')
  @HttpCode(204)
  nextCall(@Body() body: unknown): void {
    const { route, effect, times } = parse(nextCall, body);
    planFault(route, effect, times);
  }

  @Post('events')
  @HttpCode(204)
  mode(@Body() body: unknown): void {
    this.webhooks.mode = parse(sendMode, body).mode;
  }

  @Get('events')
  events(): StoredEvent[] {
    return this.store.data.events;
  }

  @Post('events/release')
  @HttpCode(200)
  async release(@Body() body: unknown): Promise<{ sent: number }> {
    return { sent: await this.webhooks.release(parse(releaseOrder, body).order) };
  }

  @Post('events/:id/resend')
  @HttpCode(200)
  async resend(@Param('id') id: string): Promise<StoredEvent> {
    const event = await this.webhooks.resend(id);
    if (!event) throw new NotFoundException('No such event');
    return event;
  }

  /** Pays without the page, also another amount than the page asks for. */
  @Post('sessions/:id/pay')
  @HttpCode(200)
  pay(@Param('id') id: string, @Body() body: unknown): StubSession {
    const { amount } = parse(payment, body);
    return translated(() => this.stub.pay(id, amount));
  }

  @Post('refunds/next')
  @HttpCode(204)
  refundResult(@Body() body: unknown): void {
    this.stub.nextRefund = parse(nextRefund, body).result;
  }

  @Post('refunds/:id')
  @HttpCode(200)
  settle(@Param('id') id: string, @Body() body: unknown): StubRefund {
    const { status } = parse(settlement, body);
    return translated(() => this.stub.settleRefund(id, status));
  }

  /** Back to normal behaviour. With `data: true` it also deletes every session and refund. */
  @Post('reset')
  @HttpCode(204)
  reset(@Body() body: unknown): void {
    const { data } = parse(z.strictObject({ data: z.boolean().default(false) }), body);
    clearFaults();
    this.webhooks.mode = 'normal';
    this.stub.nextRefund = 'succeeded';
    if (data) this.store.clear();
  }
}

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body ?? {});
  if (result.success) return result.data;
  throw new BadRequestException(z.prettifyError(result.error));
}

function translated<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    if (error instanceof StripeError) throw new HttpException(error.message, error.status);
    throw error;
  }
}
