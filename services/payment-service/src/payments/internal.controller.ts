import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Role, type PaymentConfigDto, type PaymentPageDto } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { ProviderService } from '../provider/provider.service';
import { RefundsService } from '../refunds/refunds.service';
import { CreatePaymentDto } from './dto';
import { PaymentsService } from './payments.service';

/** For session-service. The gateway never proxies `/internal`. */
@ApiExcludeController()
@Controller('internal/payments')
@Roles(Role.Service)
export class InternalController {
  constructor(
    private readonly provider: ProviderService,
    private readonly payments: PaymentsService,
    private readonly refunds: RefundsService,
  ) {}

  @Get('config')
  config(): PaymentConfigDto {
    return { onlinePayment: this.provider.enabled };
  }

  @Post()
  create(@Body() body: CreatePaymentDto): Promise<PaymentPageDto> {
    return this.payments.create(body);
  }

  @Get(':bookingId/page')
  page(@Param('bookingId', ParseUUIDPipe) bookingId: string): Promise<PaymentPageDto> {
    return this.payments.page(bookingId);
  }

  @Post(':bookingId/refresh')
  @HttpCode(204)
  refresh(@Param('bookingId', ParseUUIDPipe) bookingId: string): Promise<void> {
    return this.payments.refresh(bookingId);
  }

  @Post(':bookingId/expire')
  @HttpCode(204)
  expire(@Param('bookingId', ParseUUIDPipe) bookingId: string): Promise<void> {
    return this.payments.expire(bookingId);
  }

  @Post(':bookingId/refund')
  @HttpCode(204)
  refund(@Param('bookingId', ParseUUIDPipe) bookingId: string): Promise<void> {
    return this.refunds.request(bookingId);
  }
}
