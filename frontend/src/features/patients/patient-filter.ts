import { fullName, type PatientDto } from '@hypoxy/contracts';

function normalize(value: string): string {
  return value.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}

/** Digits, spaces and phone punctuation only: a query that can be a phone number. */
const PHONE_QUERY = /^[\d\s()+-]+$/;

/**
 * Matches name, card number, email or phone; and the group when one is chosen. The phone
 * is matched by its digits, and only for a query without letters, so a card number such
 * as HX-1002 does not also find every phone number with 1002 in it.
 */
export function filterPatients(
  patients: readonly PatientDto[],
  { query, groupId }: { query: string; groupId: string | null },
): PatientDto[] {
  const needle = normalize(query);
  const digits = PHONE_QUERY.test(query.trim()) ? query.replace(/\D/g, '') : '';
  return patients.filter((patient) => {
    if (groupId && patient.groupId !== groupId) return false;
    if (!needle) return true;
    const haystack = normalize(
      [fullName(patient), patient.patronymic ?? '', patient.cardNumber, patient.email].join(' '),
    );
    if (haystack.includes(needle)) return true;
    return digits.length >= 3 && patient.phone.replace(/\D/g, '').includes(digits);
  });
}

export function sortPatients(patients: readonly PatientDto[]): PatientDto[] {
  return [...patients].sort(
    (a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName),
  );
}
