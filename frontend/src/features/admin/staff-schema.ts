import {
  UserRole,
  type CreateStaffUserInput,
  type StaffRole,
  type UserDto,
} from '@hypoxy/contracts';
import { z } from 'zod';

export const staffSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter the first name').max(60, 'Use at most 60 characters'),
  lastName: z.string().trim().min(1, 'Enter the last name').max(60, 'Use at most 60 characters'),
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
  role: z.enum([UserRole.Doctor, UserRole.Admin], 'Choose a role'),
  specializationId: z.string().transform((value) => (value === '' ? null : value)),
});

export type StaffFormValues = z.input<typeof staffSchema>;
export type StaffFormOutput = z.output<typeof staffSchema>;

export function toStaffFormValues(user?: UserDto | null): StaffFormValues {
  const role: StaffRole = user?.role === UserRole.Admin ? UserRole.Admin : UserRole.Doctor;
  return {
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    email: user?.email ?? '',
    role,
    specializationId: user?.specialization?.id ?? '',
  };
}

/** Admins have no specialization. */
export function toCreateStaffInput(values: StaffFormOutput): CreateStaffUserInput {
  return {
    ...values,
    specializationId: values.role === UserRole.Doctor ? values.specializationId : null,
  };
}
