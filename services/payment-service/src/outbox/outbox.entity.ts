import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { PaymentStatus } from '@hypoxy/contracts';

/** A payment change that session-service must learn. Written with the change, in one transaction. */
@Entity('outbox')
@Index(['bookingId', 'id'])
export class OutboxMessage {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'uuid' })
  bookingId!: string;

  @Column({ type: 'uuid' })
  paymentId!: string;

  @Column({ type: 'enum', enum: Object.values(PaymentStatus) })
  status!: PaymentStatus;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  /** Empty when it was delivered. */
  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  nextAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
