import type { EntityManager } from 'typeorm';

/**
 * Lets one transaction at a time change the calendar of a doctor. Without it, a patient
 * could book a day at the same moment as the doctor blocks it. The lock ends with the
 * transaction.
 */
export async function lockDoctorCalendar(manager: EntityManager, doctorId: string): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [doctorId]);
}
