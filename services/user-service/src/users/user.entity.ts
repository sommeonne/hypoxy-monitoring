import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole, type DoctorProfileDto, type UserDto } from '@hypoxy/contracts';
import { Specialization, toSpecializationDto } from '../specializations/specialization.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', unique: true })
  email!: string;

  @Column({ type: 'varchar', default: '' })
  firstName!: string;

  @Column({ type: 'varchar', default: '' })
  lastName!: string;

  @Column({ type: 'enum', enum: Object.values(UserRole), default: UserRole.Doctor })
  role!: UserRole;

  @Column({ type: 'varchar', nullable: true, unique: true })
  googleId!: string | null;

  /** Links a patient account to its record in patient-service. */
  @Column({ type: 'uuid', nullable: true, unique: true })
  patientId!: string | null;

  @ManyToOne(() => Specialization, { nullable: true, eager: true, onDelete: 'SET NULL' })
  @JoinColumn()
  specialization!: Specialization | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    specialization: user.specialization ? toSpecializationDto(user.specialization) : null,
    patientId: user.patientId,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toDoctorProfileDto(user: User): DoctorProfileDto {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    specialization: user.specialization?.name ?? null,
  };
}
