import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  Role,
  type BookingDto,
  type BookingSettingsDto,
  type DaySlotsDto,
  type PaymentPageDto,
} from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { BookingPaymentsService } from './booking-payments.service';
import { toBookingDto } from './booking.entity';
import { BookingsService } from './bookings.service';
import { CancelBookingDto, CreateBookingDto } from './dto/booking.dto';
import { BookingSettingsBody } from './dto/schedule.dto';
import { ScheduleService } from './schedule.service';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly bookings: BookingsService,
    private readonly schedule: ScheduleService,
    private readonly payments: BookingPaymentsService,
  ) {}

  @Get('settings')
  @Roles(Role.Admin, Role.Doctor, Role.Patient)
  async settings(): Promise<BookingSettingsDto> {
    return this.withPayment(await this.schedule.settings());
  }

  @Put('settings')
  @Roles(Role.Admin)
  async updateSettings(@Body() body: BookingSettingsBody): Promise<BookingSettingsDto> {
    return this.withPayment(await this.schedule.updateSettings(body));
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
    return toBookingDto(await this.payments.create(patient, body));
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
    @Body() body: CancelBookingDto,
  ): Promise<BookingDto> {
    return toBookingDto(await this.payments.cancel(id, user, body.status));
  }

  /** Where the patient pays for a held booking. */
  @Get(':id/payment-page')
  @Roles(Role.Patient)
  paymentPage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() patient: AuthUser,
  ): Promise<PaymentPageDto> {
    return this.payments.page(id, patient);
  }

  /** Asks the payment provider now, for a patient who came back before the webhook. */
  @Post(':id/payment/refresh')
  @HttpCode(200)
  @Roles(Role.Patient)
  async refreshPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() patient: AuthUser,
  ): Promise<BookingDto> {
    return toBookingDto(await this.payments.refresh(id, patient));
  }

  private async withPayment(settings: BookingSettingsDto): Promise<BookingSettingsDto> {
    return { ...settings, onlinePayment: await this.payments.onlinePayment() };
  }
}
