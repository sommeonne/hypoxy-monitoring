import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { SlotMinutes } from '@hypoxy/contracts';

/** One row for the whole clinic. It appears when the administrator first saves it. */
export const BOOKING_SETTINGS_ID = 1;

@Entity('booking_settings')
export class BookingSettings {
  @PrimaryColumn({ type: 'int' })
  id!: number;

  @Column({ type: 'int' })
  slotMinutes!: SlotMinutes;

  @Column({ type: 'int' })
  priceCents!: number;
}
