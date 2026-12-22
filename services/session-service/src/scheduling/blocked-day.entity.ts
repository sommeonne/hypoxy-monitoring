import { Entity, PrimaryColumn } from 'typeorm';

@Entity('blocked_days')
export class BlockedDay {
  @PrimaryColumn({ type: 'uuid' })
  doctorId!: string;

  /** `YYYY-MM-DD` in clinic time. Postgres `date` values arrive as strings. */
  @PrimaryColumn({ type: 'date' })
  date!: string;
}
