import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Role, type CountDto } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { BookingsService } from '../scheduling/bookings.service';
import { SessionsService } from '../sessions/sessions.service';

/** Service-to-service routes. The gateway never proxies `/internal`. */
@ApiExcludeController()
@Controller('internal')
@Roles(Role.Service)
export class InternalController {
  constructor(
    private readonly sessions: SessionsService,
    private readonly bookings: BookingsService,
  ) {}

  @Get('patients/:patientId/active-sessions/count')
  activeCount(@Param('patientId', ParseUUIDPipe) patientId: string): Promise<CountDto> {
    return this.sessions.countActiveForPatient(patientId);
  }

  @Get('patients/:patientId/upcoming-bookings/count')
  upcomingBookings(@Param('patientId', ParseUUIDPipe) patientId: string): Promise<CountDto> {
    return this.bookings.countUpcomingForPatient(patientId);
  }
}
