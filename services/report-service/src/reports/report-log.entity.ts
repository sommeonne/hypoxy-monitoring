import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { ROLES, type Role } from '@hypoxy/contracts';

export const ReportKind = {
  Pdf: 'pdf',
  Excel: 'excel',
  Email: 'email',
} as const;
export type ReportKind = (typeof ReportKind)[keyof typeof ReportKind];

/** Audit trail: who generated or sent which session report. */
@Entity('report_log')
export class ReportLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  sessionId!: string;

  @Column({ type: 'uuid' })
  patientId!: string;

  @Column({ type: 'uuid' })
  requestedBy!: string;

  @Column({ type: 'enum', enum: ROLES })
  requestedByRole!: Role;

  @Column({ type: 'enum', enum: Object.values(ReportKind) })
  kind!: ReportKind;

  @Column({ type: 'varchar', nullable: true })
  sentTo!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
