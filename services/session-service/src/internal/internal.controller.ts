import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Role, type CountDto, type PaymentStateAnswer } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { BookingPaymentsService } from '../scheduling/booking-payments.service';
import { BookingsService } from '../scheduling/bookings.service';
import { SessionsService } from '../sessions/sessions.service';
import { PaymentStateDto } from './payment-state.dto';

/** Service-to-service routes. The gateway never proxies `/internal`. */
@ApiExcludeController()
@Controller('internal')
@Roles(Role.Service)
export class InternalController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly bookings: BookingsService,
    private readonly payments: BookingPaymentsService,
  ) {}

  @Get('patients/:patientId/active-sessions/count')
  activeCount(@Param('patientId', ParseUUIDPipe) patientId: string): Promise<CountDto> {
    return this.sessions.countActiveForPatient(patientId);
  }

  @Get('patients/:patientId/upcoming-bookings/count')
  upcomingBookings(@Param('patientId', ParseUUIDPipe) patientId: string): Promise<CountDto> {
    return this.bookings.countUpcomingForPatient(patientId);
  }

  /** payment-service reports each change of a payment. */
  @Post('bookings/:id/payment-state')
  @HttpCode(200)
  paymentState(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PaymentStateDto,
  ): Promise<PaymentStateAnswer> {
    return this.payments.applyPaymentState(id, body);
  }
}
