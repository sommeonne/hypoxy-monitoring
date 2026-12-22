import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { SessionStatus, type SessionDto, type SessionSummary } from '@hypoxy/contracts';

@Entity('sessions')
/** The device streams into the doctor's live session, so a doctor runs one at a time. */
@Index('UQ_sessions_active_doctor', ['doctorId'], { unique: true, where: `"status" = 'active'` })
@Index('UQ_sessions_active_patient', ['patientId'], { unique: true, where: `"status" = 'active'` })
export class Session {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  patientId!: string;

  @Index()
  @Column({ type: 'uuid' })
  doctorId!: string;

  /** Empty only for sessions from before bookings, and for seeded ones. */
  @Column({ type: 'uuid', nullable: true, unique: true })
  bookingId!: string | null;

  @Column({ type: 'enum', enum: Object.values(SessionStatus), default: SessionStatus.Active })
  status!: SessionStatus;

  @Column({ type: 'timestamptz' })
  startedAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  endedAt!: Date | null;

  @Column({ type: 'float', nullable: true })
  o2Percentage!: number | null;

  @Column({ type: 'int', nullable: true })
  plannedDurationSeconds!: number | null;

  @Column({ type: 'jsonb', nullable: true })
  summary!: SessionSummary | null;

  @Column({ type: 'text', nullable: true })
  conclusion!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

export function toSessionDto(session: Session): SessionDto {
  return {
    id: session.id,
    patientId: session.patientId,
    doctorId: session.doctorId,
    status: session.status,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    o2Percentage: session.o2Percentage,
    plannedDurationSeconds: session.plannedDurationSeconds,
    summary: session.summary,
    conclusion: session.conclusion,
    notes: session.notes,
    createdAt: session.createdAt.toISOString(),
  };
}
