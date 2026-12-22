import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';
import { PaymentProvider, PaymentStatus } from '@hypoxy/contracts';
import type Stripe from 'stripe';

@Entity('payments')
@Index(['status', 'expiresAt'])
export class Payment {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Column({ type: 'uuid', unique: true })
  bookingId!: string;

  /** With `accountId`: a payment stays with the provider that took it. */
  @Column({ type: 'enum', enum: Object.values(PaymentProvider) })
  provider!: PaymentProvider;

  @Column({ type: 'varchar' })
  accountId!: string;

  @Column({ type: 'enum', enum: Object.values(PaymentStatus) })
  status!: PaymentStatus;

  @Column({ type: 'int' })
  amountCents!: number;

  @Column({ type: 'char', length: 3 })
  currency!: string;

  @Column({ type: 'varchar' })
  idempotencyKey!: string;

  /** Saved before the call. Not `jsonb`: a repeat must send the same bytes in the same order. */
  @Column({ type: 'json' })
  request!: Stripe.Checkout.SessionCreateParams;

  @Column({ type: 'varchar', nullable: true, unique: true })
  sessionId!: string | null;

  @Column({ type: 'text', nullable: true })
  pageUrl!: string | null;

  @Column({ type: 'varchar', nullable: true })
  paymentIntentId!: string | null;

  @Column({ type: 'int', default: 0 })
  paidCents!: number;

  /** The amount or the currency was not what we asked for. */
  @Column({ type: 'boolean', default: false })
  needsReview!: boolean;

  @Column({ type: 'timestamptz' })
  expiresAt!: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}
