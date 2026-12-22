import { Controller, Headers, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { Public } from '@hypoxy/nest-common';
import { WebhookService } from './webhook.service';

@ApiTags('payments')
@Controller('payments')
export class WebhookController {
  constructor(private readonly webhooks: WebhookService) {}

  /** Open to the internet. The signature is the only proof of the sender. */
  @Post('webhook')
  @HttpCode(200)
  @Public()
  async receive(
    @Req() request: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<{ received: true }> {
    await this.webhooks.receive(request.rawBody, signature);
    return { received: true };
  }
}
