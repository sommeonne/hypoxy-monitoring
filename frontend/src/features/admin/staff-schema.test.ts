import { UserRole } from '@hypoxy/contracts';
import { describe, expect, it } from 'vitest';
import { staffSchema, toCreateStaffInput } from './staff-schema';

describe('staff form', () => {
  it('drops the specialization of an administrator', () => {
    const values = staffSchema.parse({
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex@example.com',
      role: UserRole.Admin,
      specializationId: 'spec-1',
    });
    expect(toCreateStaffInput(values).specializationId).toBeNull();
  });

  it('keeps the specialization of a doctor and maps an empty choice to null', () => {
    const base = {
      firstName: 'Olena',
      lastName: 'K',
      email: 'o@example.com',
      role: UserRole.Doctor,
    };
    expect(
      toCreateStaffInput(staffSchema.parse({ ...base, specializationId: 'spec-1' }))
        .specializationId,
    ).toBe('spec-1');
    expect(
      toCreateStaffInput(staffSchema.parse({ ...base, specializationId: '' })).specializationId,
    ).toBeNull();
  });

  it('keeps the name limits of the API (60 characters)', () => {
    const result = staffSchema.safeParse({
      firstName: 'x'.repeat(61),
      lastName: 'Morgan',
      email: 'alex@example.com',
      role: UserRole.Admin,
      specializationId: '',
    });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Use at most 60 characters',
    ]);
  });
});
