import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { GroupDto } from '@hypoxy/contracts';

@Entity('groups')
export class Group {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'int', unique: true })
  number!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;
}

export function toGroupDto(group: Group): GroupDto {
  return { id: group.id, number: group.number, createdAt: group.createdAt.toISOString() };
}
