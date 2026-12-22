import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import {
  AlertLevel,
  Gender,
  Role,
  SessionStatus,
  type AlertDto,
  type MeasurementDto,
  type PatientDto,
  type SessionDto,
} from '@hypoxy/contracts';
import type { AuthUser, ServiceClient } from '@hypoxy/nest-common';
import { buildReportEmail, ReportMailer } from './report-mailer';
import { buildWorkbook } from './excel-report';
import { renderSessionPdf } from './pdf-report';
import { escapeHtml, reportFileName, type ReportData } from './report-data';
import { ReportsService } from './reports.service';
import type { ReportLog } from './report-log.entity';

const session: SessionDto = {
  id: 'session-1',
  patientId: 'patient-1',
  doctorId: 'doctor-1',
  status: SessionStatus.Completed,
  startedAt: '2026-12-19T09:00:00.000Z',
  endedAt: '2026-12-19T09:10:00.000Z',
  o2Percentage: 12,
  plannedDurationSeconds: 600,
  summary: {
    durationSeconds: 600,
    totalMeasurements: 2,
    alertCount: 1,
    spo2: { avg: 90, min: 85, max: 95 },
    heartRate: { avg: 80, min: 70, max: 90 },
    respiratoryRate: { avg: 15, min: 14, max: 16 },
    tidalVolume: { avg: null, min: null, max: null },
  },
  conclusion: 'Hypoxia tolerance high, reaction normal',
  notes: 'Felt fine <b>today</b>',
  createdAt: '2026-12-19T09:00:00.000Z',
};

const patient: PatientDto = {
  id: 'patient-1',
  cardNumber: 'HX/10 01',
  firstName: 'Taras',
  lastName: 'O’Neil <script>',
  patronymic: null,
  dateOfBirth: '1990-01-01',
  gender: Gender.Male,
  groupId: null,
  group: null,
  height: 180,
  weight: 80,
  address: 'Kyiv',
  phone: '+380501112233',
  email: 'taras@example.com',
  baselineHeartRate: 65,
  baselineRespiratoryRate: null,
  baselineTidalVolume: null,
  doctorId: 'doctor-1',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const measurement: MeasurementDto = {
  id: 'm-1',
  sessionId: 'session-1',
  patientId: 'patient-1',
  spo2: 95,
  heartRate: 70,
  respiratoryRate: 14,
  tidalVolume: null,
  o2Percentage: 12,
  createdAt: '2026-12-19T09:00:10.000Z',
};

const alert: AlertDto = {
  id: 'a-1',
  patientId: 'patient-1',
  sessionId: 'session-1',
  doctorId: 'doctor-1',
  measurementId: 'm-1',
  level: AlertLevel.Critical,
  values: { spo2: 70 },
  reasons: ['Oxygen saturation is critically low: 70.0%'],
  createdAt: '2026-12-19T09:05:00.000Z',
};

const data: ReportData = {
  session,
  patient,
  doctor: {
    id: 'doctor-1',
    firstName: 'Olena',
    lastName: 'Kovalenko',
    email: 'd@x.com',
    specialization: 'Sports medicine',
  },
  measurements: [measurement],
  alerts: [alert],
  timeZone: 'Europe/Kyiv',
  generatedAt: new Date('2026-12-19T10:00:00Z'),
};

describe('report helpers', () => {
  it('escapes HTML in the email', () => {
    const email = buildReportEmail(data);
    expect(email.html).toContain('Taras O’Neil &lt;script&gt;');
    expect(email.html).not.toContain('<script>');
    expect(email.subject).toBe('Your hypoxy session report, 19 December 2026');
    expect(escapeHtml(`"a" & 'b'`)).toBe('&quot;a&quot; &amp; &#39;b&#39;');
  });

  it('builds a safe file name', () => {
    expect(reportFileName(data, 'pdf')).toBe('session-2026-12-19-HX1001.pdf');
  });

  it('adds the alert sheet only when the report has alerts', () => {
    expect(buildWorkbook(data).map((sheet) => sheet.sheet)).toEqual([
      'Summary',
      'Measurements',
      'Alerts',
    ]);
    expect(buildWorkbook({ ...data, alerts: null }).map((sheet) => sheet.sheet)).toEqual([
      'Summary',
      'Measurements',
    ]);
  });

  it('renders a PDF', async () => {
    const pdf = await renderSessionPdf(data);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('refuses to email without SMTP settings', async () => {
    const mailer = new ReportMailer({
      get: (_key: string, fallback?: string) => fallback,
    } as unknown as ConfigService);
    await expect(mailer.send(data, Buffer.from(''))).rejects.toThrow(ServiceUnavailableException);
  });
});

describe('ReportsService.collect', () => {
  function setup(): { service: ReportsService; client: { get: jest.Mock } } {
    const client = {
      get: jest.fn((_base: string, path: string) => {
        if (path.startsWith('/sessions/')) return Promise.resolve(session);
        if (path.startsWith('/device/')) return Promise.resolve([measurement]);
        if (path.startsWith('/internal/patients/')) return Promise.resolve(patient);
        if (path.startsWith('/alerts')) return Promise.resolve([alert]);
        return Promise.reject(new Error('profile down'));
      }),
    };
    const service = new ReportsService(
      { insert: jest.fn() } as unknown as Repository<ReportLog>,
      client as unknown as ServiceClient,
      {} as unknown as ReportMailer,
      { get: (_key: string, fallback?: string) => fallback } as unknown as ConfigService,
    );
    return { service, client };
  }

  it('reads everything with the caller identity, so access rules apply to a patient', async () => {
    const { service, client } = setup();
    const caller: AuthUser = { id: 'user-3', role: Role.Patient, patientId: 'patient-1' };
    const result = await service.collect('session-1', caller, 'Not/AZone');
    expect(client.get).toHaveBeenCalledWith(expect.any(String), '/sessions/session-1', caller);
    expect(client.get).toHaveBeenCalledWith(
      expect.any(String),
      '/device/measurements/session-1',
      caller,
    );
    expect(client.get).toHaveBeenCalledWith(
      expect.any(String),
      '/alerts?sessionId=session-1',
      caller,
    );
    expect(result.alerts).toEqual([alert]);
    expect(result.doctor).toBeNull();
    expect(result.timeZone).toBe('UTC');
  });

  it('includes alerts for the doctor', async () => {
    const { service } = setup();
    const result = await service.collect(
      'session-1',
      { id: 'doctor-1', role: Role.Doctor, patientId: null },
      'Europe/Kyiv',
    );
    expect(result.alerts).toEqual([alert]);
    expect(result.timeZone).toBe('Europe/Kyiv');
  });
});
