import { Body, Controller, Get, HttpStatus, Param, ParseUUIDPipe, Post, Res } from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Role, type MeasurementDto } from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { MeasurementsService } from './measurements.service';
import { MeasurementInputDto } from './dto/measurement.dto';
import { toMeasurementDto } from './measurement.entity';

@ApiTags('device')
@Controller('device')
export class MeasurementsController {
  constructor(private readonly measurements: MeasurementsService) {}

  /** The device signs in as the doctor and streams into the doctor's live session. */
  @Post('measurements')
  @Roles(Role.Doctor)
  @ApiNoContentResponse({ description: 'No live session: the reading is dropped' })
  async record(
    @CurrentUser() doctor: AuthUser,
    @Body() dto: MeasurementInputDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MeasurementDto | undefined> {
    const saved = await this.measurements.record(doctor, dto);
    if (!saved) {
      res.status(HttpStatus.NO_CONTENT);
      return undefined;
    }
    return toMeasurementDto(saved);
  }

  @Get('measurements/:sessionId')
  @Roles(Role.Doctor, Role.Patient)
  async forSession(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<MeasurementDto[]> {
    return (await this.measurements.findForSession(sessionId, user)).map(toMeasurementDto);
  }
}
