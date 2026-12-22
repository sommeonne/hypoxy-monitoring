import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Role, type UserDto } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { UsersService } from '../users/users.service';
import { PatientAccountDto } from '../users/dto/user.dto';
import { toUserDto } from '../users/user.entity';

/** Service-to-service routes. The gateway never proxies `/internal`. */
@ApiExcludeController()
@Controller('internal/patient-accounts')
@Roles(Role.Service)
export class PatientAccountsController {
  constructor(private readonly users: UsersService) {}

  @Put(':patientId')
  async upsert(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Body() dto: PatientAccountDto,
  ): Promise<UserDto> {
    return toUserDto(await this.users.upsertPatientAccount(patientId, dto));
  }

  @Delete(':patientId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('patientId', ParseUUIDPipe) patientId: string): Promise<void> {
    return this.users.removePatientAccount(patientId);
  }
}
