import { fullName, type PatientDto } from '@hypoxy/contracts';

function normalize(value: string): string {
  return value.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}

/** Matches name, card number, email or phone; and the group when one is chosen. */
export function filterPatients(
  patients: readonly PatientDto[],
  { query, groupId }: { query: string; groupId: string | null },
): PatientDto[] {
  const needle = normalize(query);
  const digits = query.replace(/\D/g, '');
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
