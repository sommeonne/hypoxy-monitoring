import { Controller, Get, Param, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { takeFault, type FaultRoute } from './faults';
import { Idempotency, type Answer } from './idempotency';
import { StubService } from './stub.service';
import { invalid, StripeError } from './stripe-error';

/** Longer than payment-service waits for an answer. */
const HANG_MS = 15_000;

const whole = z.string().regex(/^\d+$/).transform(Number);
const metadata = z.record(z.string(), z.string()).default({});

/** Strict: a parameter that Stripe does not know must not pass here and fail there. */
const sessionBody = z.strictObject({
  mode: z.literal('payment'),
  line_items: z.tuple([
    z.strictObject({
      quantity: z.literal('1'),
      price_data: z.strictObject({
        currency: z.string().length(3),
        unit_amount: whole,
        product_data: z.strictObject({ name: z.string().min(1) }),
      }),
    }),
  ]),
  allowed_payment_method_types: z.tuple([z.literal('card')]),
  adaptive_pricing: z.strictObject({ enabled: z.enum(['true', 'false']) }).optional(),
  expires_at: whole,
  success_url: z.url(),
  cancel_url: z.url().optional(),
  metadata,
  payment_intent_data: z.strictObject({ metadata }).optional(),
});

const refundBody = z.strictObject({
  payment_intent: z.string(),
  amount: whole.optional(),
  metadata,
});

const page = {
  limit: whole.pipe(z.number().min(1).max(100)).optional(),
  starting_after: z.string().optional(),
};
const sessionsQuery = z.strictObject({ 'created[gte]': whole.optional(), ...page });
const refundsQuery = z.strictObject({ payment_intent: z.string(), ...page });

@ApiTags('stripe')
@Controller('v1')
export class ApiController {
  constructor(
    private readonly stub: StubService,
    private readonly idempotency: Idempotency,
  ) {}

  @Post('checkout/sessions')
  async createSession(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.answer(req, res, 'create', () => {
      const body = parse(sessionBody, req.body);
      const [item] = body.line_items;
      return this.stub.createSession({
        amount: item.price_data.unit_amount,
        currency: item.price_data.currency,
        description: item.price_data.product_data.name,
        expiresAt: body.expires_at,
        successUrl: body.success_url,
        cancelUrl: body.cancel_url ?? null,
        metadata: body.metadata,
        intentMetadata: body.payment_intent_data?.metadata ?? {},
      });
    });
  }

  @Get('checkout/sessions')
  async listSessions(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.answer(req, res, 'retrieve', () => {
      const query = parse(sessionsQuery, req.query);
      return list('/v1/checkout/sessions', this.stub.sessions(query['created[gte]'] ?? 0), query);
    });
  }

  @Get('checkout/sessions/:id')
  async getSession(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.answer(req, res, 'retrieve', () => this.stub.session(id));
  }

  @Post('checkout/sessions/:id/expire')
  async expireSession(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.answer(req, res, null, () => this.stub.expireSession(id));
  }

  @Get('payment_intents/:id')
  async getIntent(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.answer(req, res, 'retrieve', () => this.stub.intent(id));
  }

  @Post('refunds')
  async createRefund(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.answer(req, res, 'refund', () => {
      const body = parse(refundBody, req.body);
      return this.stub.createRefund(body.payment_intent, body.amount, body.metadata);
    });
  }

  @Get('refunds')
  async listRefunds(@Req() req: Request, @Res() res: Response): Promise<void> {
    await this.answer(req, res, 'retrieve', () => {
      const query = parse(refundsQuery, req.query);
      return list('/v1/refunds', this.stub.refunds(query.payment_intent), query);
    });
  }

  @Get('refunds/:id')
  async getRefund(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await this.answer(req, res, 'retrieve', () => this.stub.refund(id));
  }

  /** Applies a planned fault and the idempotency key, and answers in Stripe's shape. */
  private async answer(
    req: Request,
    res: Response,
    route: FaultRoute | null,
    work: () => unknown,
  ): Promise<void> {
    const fault = route ? takeFault(route) : undefined;
    if (fault === 'timeout') {
      await hang(req);
      return;
    }
    const key = req.method === 'POST' ? req.header('idempotency-key') : undefined;
    const perform = (): Answer => {
      if (fault === 'error500') {
        const error = new StripeError(500, 'api_error', 'An unknown error occurred');
        return { status: error.status, body: error.toBody() };
      }
      return { status: 200, body: work() };
    };
    let answer: Answer;
    try {
      answer = this.idempotency.run(key, `${req.method} ${req.path}`, req.body, perform);
    } catch (error) {
      if (!(error instanceof StripeError)) throw error;
      answer = { status: error.status, body: error.toBody() };
    }
    if (fault === 'timeout_after_success') {
      await hang(req);
      return;
    }
    // The SDK would repeat a 500 by itself; payment-service decides that.
    res
      .status(answer.status)
      .set('Request-Id', `req_stub_${String(Date.now())}`)
      .json(answer.body);
  }
}

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const [issue] = result.error.issues;
  const where = issue?.path.join('.') ?? '';
  throw invalid(`Invalid request: ${where} ${issue?.message ?? ''}`.trim(), 'parameter_invalid');
}

function list<T extends { id: string }>(
  url: string,
  items: T[],
  { limit = 10, starting_after: after }: { limit?: number; starting_after?: string },
): { object: 'list'; url: string; has_more: boolean; data: T[] } {
  const from = after ? items.findIndex((item) => item.id === after) + 1 : 0;
  return {
    object: 'list',
    url,
    has_more: items.length > from + limit,
    data: items.slice(from, from + limit),
  };
}

/** No answer: the caller runs into its own timeout. */
async function hang(req: Request): Promise<void> {
  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, HANG_MS);
    req.socket.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
  });
  req.socket.destroy();
}
