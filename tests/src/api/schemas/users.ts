import {
  USER_ROLES,
  type DoctorProfileDto,
  type SpecializationDto,
  type UserDto,
} from '@hypoxy/contracts';
import { z } from 'zod';
import { isoDateTime, uuid } from './common';
import { contract } from './contract';

export const specializationSchema = contract<SpecializationDto>()(
  // No minimum length: the contract promises a string, and BUG-01 stores an empty one.
  z.strictObject({ id: uuid, name: z.string(), createdAt: isoDateTime }),
);
export const specializationsSchema = z.array(specializationSchema);

export const userSchema = contract<UserDto>()(
  z.strictObject({
    id: uuid,
    email: z.email(),
    firstName: z.string(),
    lastName: z.string(),
    role: z.enum(USER_ROLES),
    specialization: specializationSchema.nullable(),
    patientId: uuid.nullable(),
    createdAt: isoDateTime,
  }),
);
export const usersSchema = z.array(userSchema);

export const doctorProfileSchema = contract<DoctorProfileDto>()(
  z.strictObject({
    id: uuid,
    firstName: z.string(),
    lastName: z.string(),
    email: z.email(),
    specialization: z.string().nullable(),
  }),
);
