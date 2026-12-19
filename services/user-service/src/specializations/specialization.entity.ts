import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { SpecializationDto } from '@hypoxy/contracts';

@Entity('specializations')
export class Specialization {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  name!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

export function toSpecializationDto(entity: Specialization): SpecializationDto {
  return { id: entity.id, name: entity.name, createdAt: entity.createdAt.toISOString() };
}
