import { IsOptional, IsUUID } from 'class-validator';

export interface AlertFilters {
  sessionId?: string;
  patientId?: string;
}

export class AlertFiltersDto implements AlertFilters {
  @IsOptional()
  @IsUUID()
  sessionId?: string;

  @IsOptional()
  @IsUUID()
  patientId?: string;
}
