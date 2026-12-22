import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  Role,
  type BookingDto,
  type BookingSettingsDto,
  type DaySlotsDto,
} from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { toBookingDto } from './booking.entity';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/booking.dto';
import { BookingSettingsBody } from './dto/schedule.dto';
import { ScheduleService } from './schedule.service';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly schedule: ScheduleService,
  ) {}

  @Get('settings')
  @Roles(Role.Admin, Role.Doctor, Role.Patient)
  settings(): Promise<BookingSettingsDto> {
    return this.schedule.settings();
  }

  @Put('settings')
  @Roles(Role.Admin)
  updateSettings(@Body() body: BookingSettingsBody): Promise<BookingSettingsDto> {
    return this.schedule.updateSettings(body);
  }

  @Get('slots')
  @Roles(Role.Patient)
  slots(@CurrentUser() patient: AuthUser): Promise<DaySlotsDto[]> {
    return this.bookings.slots(patient);
  }

  @Post()
  @Roles(Role.Patient)
  async create(
    @CurrentUser() patient: AuthUser,
    @Body() body: CreateBookingDto,
  ): Promise<BookingDto> {
    return toBookingDto(await this.bookings.create(patient, body));
  }

  @Get()
  @Roles(Role.Admin, Role.Doctor, Role.Patient)
  async list(@CurrentUser() user: AuthUser): Promise<BookingDto[]> {
    return (await this.bookings.list(user)).map(toBookingDto);
  }

  @Put(':id/cancel')
  @Roles(Role.Admin, Role.Doctor, Role.Patient)
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<BookingDto> {
    return toBookingDto(await this.bookings.cancel(id, user));
  }
}
