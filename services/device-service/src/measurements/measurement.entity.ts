import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { MeasurementDto } from '@hypoxy/contracts';

@Entity('measurements')
@Index('IDX_measurements_session_time', ['sessionId', 'createdAt'])
export class Measurement {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  sessionId!: string;

  @Index()
  @Column({ type: 'uuid' })
  patientId!: string;

  @Column({ type: 'float' })
  spo2!: number;

  @Column({ type: 'float' })
  heartRate!: number;

  @Column({ type: 'float' })
  respiratoryRate!: number;

  @Column({ type: 'float', nullable: true })
  tidalVolume!: number | null;

  @Column({ type: 'float', nullable: true })
  o2Percentage!: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

export function toMeasurementDto(measurement: Measurement): MeasurementDto {
  return {
    id: measurement.id,
    sessionId: measurement.sessionId,
    patientId: measurement.patientId,
    spo2: measurement.spo2,
    heartRate: measurement.heartRate,
    respiratoryRate: measurement.respiratoryRate,
    tidalVolume: measurement.tidalVolume,
    o2Percentage: measurement.o2Percentage,
    createdAt: measurement.createdAt.toISOString(),
  };
}
