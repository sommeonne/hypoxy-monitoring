import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role, type PatientDto } from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { PatientsService } from './patients.service';
import { BaselineVitalsDto, PatientFiltersDto, PatientInputDto } from './dto/patient.dto';
import { toPatientDto } from './patient.entity';

@ApiTags('patients')
@Controller('patients')
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Get()
  @Roles(Role.Doctor, Role.Admin)
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query() filters: PatientFiltersDto,
  ): Promise<PatientDto[]> {
    return (await this.patients.findForUser(user, filters)).map(toPatientDto);
  }

  @Post()
  @Roles(Role.Doctor)
  async create(@CurrentUser() doctor: AuthUser, @Body() dto: PatientInputDto): Promise<PatientDto> {
    return toPatientDto(await this.patients.create(doctor.id, dto));
  }

  @Get('me')
  @Roles(Role.Patient)
  async me(@CurrentUser() user: AuthUser): Promise<PatientDto> {
    return toPatientDto(await this.patients.findAccessible(user.patientId ?? '', user));
  }

  @Get(':id')
  @Roles(Role.Doctor, Role.Patient, Role.Admin)
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<PatientDto> {
    return toPatientDto(await this.patients.findAccessible(id, user));
  }

  @Put(':id')
  @Roles(Role.Doctor)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() doctor: AuthUser,
    @Body() dto: PatientInputDto,
  ): Promise<PatientDto> {
    return toPatientDto(await this.patients.update(id, doctor, dto));
  }

  /** Doctors measure the resting vitals at the first visit; sessions need them. */
  @Put(':id/baseline')
  @Roles(Role.Doctor, Role.Admin)
  async setBaseline(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: BaselineVitalsDto,
  ): Promise<PatientDto> {
    return toPatientDto(await this.patients.setBaseline(id, user, dto));
  }

  @Delete(':id')
  @Roles(Role.Doctor, Role.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser): Promise<void> {
    return this.patients.remove(id, actor);
  }
}
