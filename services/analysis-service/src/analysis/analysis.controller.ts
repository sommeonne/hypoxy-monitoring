import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role, evaluateVitals, type VitalAnomaly } from '@hypoxy/contracts';
import { Roles } from '@hypoxy/nest-common';
import { VitalValuesDto } from './dto/analysis.dto';

interface EvaluationDto {
  critical: boolean;
  anomalies: VitalAnomaly[];
}

@ApiTags('analysis')
@Controller('analysis')
export class AnalysisController {
  /** Checks values against the critical limits. Has no side effects: it never raises an alert. */
  @Post('evaluate')
  @Roles(Role.Doctor)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check vitals against the critical limits (no alert is raised)' })
  evaluate(@Body() values: VitalValuesDto): EvaluationDto {
    const anomalies = evaluateVitals(values);
    return { critical: anomalies.length > 0, anomalies };
  }
}
