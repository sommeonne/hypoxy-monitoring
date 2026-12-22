import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role, type AlertDto } from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { AlertsService } from './alerts.service';
import { AlertFiltersDto } from './dto/alert-filters.dto';
import { toAlertDto } from './alert.entity';

/** Read-only: alerts come only from the analysis stream, never from an HTTP call. */
@ApiTags('alerts')
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @Roles(Role.Doctor, Role.Patient)
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query() filters: AlertFiltersDto,
  ): Promise<AlertDto[]> {
    return (await this.alerts.findForUser(user, filters)).map(toAlertDto);
  }
}
