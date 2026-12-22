import { Column, Entity, PrimaryColumn } from 'typeorm';

export const INSTALLATION_ROW = 1;

/** One row. Several installations can share one Stripe account and tell their objects apart. */
@Entity('installation')
export class Installation {
  @PrimaryColumn({ type: 'int' })
  id!: number;

  @Column({ type: 'uuid' })
  installationId!: string;
}
