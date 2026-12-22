import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

export const EventResult = { Waiting: 'waiting', Done: 'done', Ignored: 'ignored' } as const;
export type EventResult = (typeof EventResult)[keyof typeof EventResult];

/** One row per event id, so a repeated delivery does nothing. The payload is not kept. */
@Entity('webhook_events')
export class WebhookEvent {
  @PrimaryColumn({ type: 'varchar' })
  id!: string;

  @Column({ type: 'varchar' })
  type!: string;

  @Column({ type: 'varchar', nullable: true })
  objectId!: string | null;

  @Column({ type: 'enum', enum: Object.values(EventResult) })
  result!: EventResult;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  nextAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  receivedAt!: Date;
}
