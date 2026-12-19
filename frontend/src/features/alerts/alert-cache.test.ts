import type { AlertDto } from '@hypoxy/contracts';
import { describe, expect, it } from 'vitest';
import { queryKeys } from '@/lib/query-keys';
import { makePatient } from '@/test/fixtures';
import { createTestQueryClient } from '@/test/render';
import { appendAlert, findPatientName } from './alert-cache';

const alert: AlertDto = {
  id: 'a-1',
  patientId: 'patient-1',
  sessionId: 'session-1',
  doctorId: 'user-1',
  measurementId: 'm-1',
  level: 'CRITICAL',
  values: { spo2: 72 },
  reasons: ['Oxygen saturation is critically low: 72.0%'],
  createdAt: '2026-12-01T10:05:00.000Z',
};

describe('alert cache', () => {
  it('adds a live alert to the cached list of its session once', () => {
    const client = createTestQueryClient();
    client.setQueryData<AlertDto[]>(queryKeys.sessionAlerts('session-1'), []);
    appendAlert(client, alert);
    appendAlert(client, alert);
    expect(client.getQueryData(queryKeys.sessionAlerts('session-1'))).toEqual([alert]);
  });

  it('does not create a list nobody loaded', () => {
    const client = createTestQueryClient();
    appendAlert(client, alert);
    expect(client.getQueryData(queryKeys.sessionAlerts('session-1'))).toBeUndefined();
  });

  it('finds the patient name in any cached patient data', () => {
    const client = createTestQueryClient();
    expect(findPatientName(client, 'patient-1')).toBe('Patient');
    client.setQueryData(queryKeys.patients({ groupId: 'g' }), [makePatient()]);
    expect(findPatientName(client, 'patient-1')).toBe('Taras Melnyk');
  });
});
