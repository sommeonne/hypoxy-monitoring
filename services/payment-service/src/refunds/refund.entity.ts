import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';

export const RefundState = {
  /** Not accepted by the provider yet. */
  New: 'new',
  Pending: 'pending',
  Succeeded: 'succeeded',
  Failed: 'failed',
} as const;
export type RefundState = (typeof RefundState)[keyof typeof RefundState];

@Entity('refunds')
export class Refund {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  paymentId!: string;

  @Column({ type: 'varchar', nullable: true, unique: true })
  providerRefundId!: string | null;

  @Column({ type: 'int' })
  amountCents!: number;

  @Column({ type: 'enum', enum: Object.values(RefundState) })
  state!: RefundState;

  @Column({ type: 'varchar', nullable: true })
  failureReason!: string | null;

  /** A new number gives a new idempotency key. */
  @Column({ type: 'int', default: 1 })
  keyNumber!: number;

  @Column({ type: 'timestamptz' })
  keyCreatedAt!: Date;

  /** The provider answered 5xx: look for the refund before the next attempt. */
  @Column({ type: 'boolean', default: false })
  unclear!: boolean;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  /** The next attempt to send it. Empty when the provider has it. */
  @Index()
  @Column({ type: 'timestamptz', nullable: true })
  nextAt!: Date | null;

  /** When the recovery job last read it. */
  @Column({ type: 'timestamptz', nullable: true })
  checkedAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
