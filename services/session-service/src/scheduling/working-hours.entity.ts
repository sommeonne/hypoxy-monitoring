import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { Weekday, WorkingHours } from '@hypoxy/contracts';

/** The hours of a doctor on one weekday. No row means a day off. */
@Entity('working_hours')
export class WorkingHoursEntity implements WorkingHours {
  @PrimaryColumn({ type: 'uuid' })
  doctorId!: string;

  @PrimaryColumn({ type: 'int' })
  weekday!: Weekday;

  /** `HH:mm` in clinic time. */
  @Column({ type: 'varchar', length: 5 })
  from!: string;

  @Column({ type: 'varchar', length: 5 })
  to!: string;
}
