import { Gender, type PatientInput } from '@hypoxy/contracts';
import { E2E_PREFIX, uniqueToken } from './unique';

/** A valid patient with a card number and an email no other test uses. */
export function buildPatient(overrides: Partial<PatientInput> = {}): PatientInput {
  const token = uniqueToken();
  return {
    cardNumber: `${E2E_PREFIX}-${token}`,
    firstName: E2E_PREFIX,
    lastName: `Patient ${token}`,
    patronymic: null,
    dateOfBirth: '1990-05-17',
    gender: Gender.Female,
    groupId: null,
    height: 170,
    weight: 65,
    address: '1 Test St, Kyiv',
    phone: '+380500000000',
    email: `e2e.patient.${token}@e2e.hypoxy.test`,
    baselineHeartRate: 68,
    baselineRespiratoryRate: 15,
    baselineTidalVolume: 500,
    ...overrides,
  };
}
