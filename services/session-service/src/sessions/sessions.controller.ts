import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role, type SessionDto } from '@hypoxy/contracts';
import { CurrentUser, Roles, type AuthUser } from '@hypoxy/nest-common';
import { SessionsService } from './sessions.service';
import { StartSessionDto, UpdateSessionNotesDto } from './dto/session.dto';
import { toSessionDto } from './session.entity';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Post()
  @Roles(Role.Doctor)
  async start(@CurrentUser() doctor: AuthUser, @Body() dto: StartSessionDto): Promise<SessionDto> {
    return toSessionDto(await this.sessions.start(doctor, dto));
  }

  @Get('active')
  @Roles(Role.Doctor)
  async active(@CurrentUser() doctor: AuthUser): Promise<SessionDto[]> {
    return (await this.sessions.findActive(doctor)).map(toSessionDto);
  }

  @Get('me')
  @Roles(Role.Patient)
  async mine(@CurrentUser() patient: AuthUser): Promise<SessionDto[]> {
    return (await this.sessions.findMine(patient)).map(toSessionDto);
  }

  @Get('patient/:patientId')
  @Roles(Role.Doctor, Role.Patient)
  async forPatient(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<SessionDto[]> {
    return (await this.sessions.findForPatient(patientId, user)).map(toSessionDto);
  }

  @Get(':id')
  @Roles(Role.Doctor, Role.Patient, Role.Service)
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<SessionDto> {
    return toSessionDto(await this.sessions.findAccessible(id, user));
  }

  @Put(':id/end')
  @Roles(Role.Doctor)
  async end(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() doctor: AuthUser,
  ): Promise<SessionDto> {
    return toSessionDto(await this.sessions.end(id, doctor));
  }

  @Patch(':id/notes')
  @Roles(Role.Doctor)
  async notes(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() doctor: AuthUser,
    @Body() dto: UpdateSessionNotesDto,
  ): Promise<SessionDto> {
    return toSessionDto(await this.sessions.updateNotes(id, doctor, dto.notes));
  }
}
