import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { AlertLevel, type AlertDto, type VitalValues } from '@hypoxy/contracts';

@Entity('alerts')
export class Alert {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  patientId!: string;

  @Index()
  @Column({ type: 'uuid' })
  sessionId!: string;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  doctorId!: string | null;

  /** One alert per reading: a redelivered stream entry cannot create a second one. */
  @Index({ unique: true })
  @Column({ type: 'uuid' })
  measurementId!: string;

  @Column({ type: 'enum', enum: Object.values(AlertLevel), default: AlertLevel.Critical })
  level!: AlertLevel;

  @Column({ type: 'jsonb' })
  values!: VitalValues;

  @Column({ type: 'jsonb', default: () => `'[]'` })
  reasons!: string[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

export function toAlertDto(alert: Alert): AlertDto {
  return {
    id: alert.id,
    patientId: alert.patientId,
    sessionId: alert.sessionId,
    doctorId: alert.doctorId,
    measurementId: alert.measurementId,
    level: alert.level,
    values: alert.values,
    reasons: alert.reasons,
    createdAt: alert.createdAt.toISOString(),
  };
}
