import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Role, type CountDto, type PatientDto } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { PatientsService } from '../patients/patients.service';
import { toPatientDto } from '../patients/patient.entity';

/** Service-to-service routes. The gateway never proxies `/internal`. */
@ApiExcludeController()
@Controller('internal')
@Roles(Role.Service)
export class InternalController {
  constructor(private readonly patients: PatientsService) {}

  @Get('patients/:id')
  async patient(@Param('id', ParseUUIDPipe) id: string): Promise<PatientDto> {
    return toPatientDto(await this.patients.findForService(id));
  }

  @Get('doctors/:doctorId/patients/count')
  count(@Param('doctorId', ParseUUIDPipe) doctorId: string): Promise<CountDto> {
    return this.patients.countForDoctor(doctorId);
  }
}
