import { UserRole, type CreateStaffUserInput } from '@hypoxy/contracts';
import { E2E_PREFIX, uniqueToken } from './unique';

/** A valid staff member with an email and a last name no other test uses. */
export function buildStaff(overrides: Partial<CreateStaffUserInput> = {}): CreateStaffUserInput {
  const token = uniqueToken();
  return {
    firstName: E2E_PREFIX,
    lastName: `Doctor ${token}`,
    email: `e2e.${token}@e2e.hypoxy.test`,
    role: UserRole.Doctor,
    specializationId: null,
    ...overrides,
  };
}
