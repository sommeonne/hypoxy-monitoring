import { Body, Controller, Delete, Get, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role, type ScheduleDto } from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { BlockedDayParams, WorkingHoursBody } from './dto/schedule.dto';
import { ScheduleService } from './schedule.service';

/** The signed-in doctor's own working hours and blocked days. */
@ApiTags('schedule')
@Controller('schedule')
@Roles(Role.Doctor)
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Get()
  get(@CurrentUser() doctor: AuthUser): Promise<ScheduleDto> {
    return this.schedule.schedule(doctor.id);
  }

  @Put('hours')
  replaceHours(
    @CurrentUser() doctor: AuthUser,
    @Body() body: WorkingHoursBody,
  ): Promise<ScheduleDto> {
    return this.schedule.replaceHours(doctor.id, body.hours);
  }

  @Put('blocked-days/:date')
  block(
    @CurrentUser() doctor: AuthUser,
    @Param() { date }: BlockedDayParams,
  ): Promise<ScheduleDto> {
    return this.schedule.blockDay(doctor.id, date);
  }

  @Delete('blocked-days/:date')
  unblock(
    @CurrentUser() doctor: AuthUser,
    @Param() { date }: BlockedDayParams,
  ): Promise<ScheduleDto> {
    return this.schedule.unblockDay(doctor.id, date);
  }
}
