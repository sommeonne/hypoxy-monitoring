import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Role, type CountDto } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { AlertsService } from '../alerts/alerts.service';

/** Service-to-service routes. The gateway never proxies `/internal`. */
@ApiExcludeController()
@Controller('internal')
@Roles(Role.Service)
export class InternalController {
  constructor(private readonly alerts: AlertsService) {}

  @Get('sessions/:id/alerts/count')
  count(@Param('id', ParseUUIDPipe) id: string): Promise<CountDto> {
    return this.alerts.countForSession(id);
  }
}
