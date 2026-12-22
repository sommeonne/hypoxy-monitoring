import {
  Column,
  CreateDateColumn,
  Entity,
  Exclusion,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BookingStatus, CancelledBy, PaymentStatus, type BookingDto } from '@hypoxy/contracts';

/**
 * The exclusion constraint makes double booking impossible, also when two patients book at
 * the same moment. A unique start time would not be enough: after a change of the slot
 * length, slots with different starts can overlap.
 */
@Entity('bookings')
@Exclusion(
  'XCL_bookings_doctor_time',
  `USING gist ("doctorId" WITH =, tstzrange("startsAt", "endsAt") WITH &&) WHERE ("status" IN ('held', 'confirmed', 'used'))`,
)
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  patientId!: string;

  @Column({ type: 'uuid' })
  doctorId!: string;

  @Column({ type: 'timestamptz' })
  startsAt!: Date;

  @Column({ type: 'timestamptz' })
  endsAt!: Date;

  /** Copied from the settings, so a later price change does not touch this booking. */
  @Column({ type: 'int' })
  priceCents!: number;

  @Column({ type: 'enum', enum: Object.values(BookingStatus) })
  status!: BookingStatus;

  @Column({ type: 'enum', enum: Object.values(CancelledBy), nullable: true })
  cancelledBy!: CancelledBy | null;

  @Column({ type: 'uuid', nullable: true })
  sessionId!: string | null;

  /** Only for a booking that waited for a payment. */
  @Column({ type: 'timestamptz', nullable: true })
  holdExpiresAt!: Date | null;

  /** The last state that payment-service reported. */
  @Column({ type: 'enum', enum: Object.values(PaymentStatus), nullable: true })
  paymentStatus!: PaymentStatus | null;

  /** The first answer to "paid". A repeated message must get the same one. */
  @Column({ type: 'boolean', nullable: true })
  paymentAccepted!: boolean | null;

  /** A payment page may still be open. It must close when the hold ends. */
  @Column({ type: 'boolean', default: false })
  pageOpen!: boolean;

  @Column({ type: 'boolean', default: false })
  refundDue!: boolean;

  /** When payment-service took the refund over. */
  @Column({ type: 'timestamptz', nullable: true })
  refundRequestedAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

export function toBookingDto(booking: Booking): BookingDto {
  return {
    id: booking.id,
    patientId: booking.patientId,
    doctorId: booking.doctorId,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    priceCents: booking.priceCents,
    status: booking.status,
    cancelledBy: booking.cancelledBy,
    sessionId: booking.sessionId,
    holdExpiresAt: booking.holdExpiresAt?.toISOString() ?? null,
    paymentStatus: booking.paymentStatus,
    refundDue: booking.refundDue,
    createdAt: booking.createdAt.toISOString(),
  };
}
