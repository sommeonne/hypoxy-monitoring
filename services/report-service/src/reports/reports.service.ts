import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Role,
  type AlertDto,
  type DoctorProfileDto,
  type MeasurementDto,
  type PatientDto,
  type SessionDto,
} from '@hypoxy/contracts';
import { SERVICE_IDENTITY, ServiceClient, serviceUrl, type AuthUser } from '@hypoxy/nest-common';
import { ReportKind, ReportLog } from './report-log.entity';
import { isValidTimeZone, reportFileName, type ReportData } from './report-data';
import { renderSessionPdf } from './pdf-report';
import { renderSessionExcel } from './excel-report';
import { ReportMailer } from './report-mailer';

export interface ReportFile {
  fileName: string;
  contentType: string;
  content: Buffer;
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(ReportLog) private readonly log: Repository<ReportLog>,
    private readonly client: ServiceClient,
    private readonly mailer: ReportMailer,
    private readonly config: ConfigService,
  ) {}

  /**
   * Collects the report data. The session and its readings are read with the caller's own
   * identity, so session-service and device-service decide whether the caller may see them.
   */
  async collect(sessionId: string, user: AuthUser, timeZone?: string): Promise<ReportData> {
    const session = await this.client.get<SessionDto>(
      this.url('SESSION_SERVICE_URL'),
      `/sessions/${sessionId}`,
      user,
    );
    const [measurements, patient, doctor, alerts] = await Promise.all([
      this.client.get<MeasurementDto[]>(
        this.url('DEVICE_SERVICE_URL'),
        `/device/measurements/${sessionId}`,
        user,
      ),
      this.client.get<PatientDto>(
        this.url('PATIENT_SERVICE_URL'),
        `/internal/patients/${session.patientId}`,
        SERVICE_IDENTITY,
      ),
      this.client
        .get<DoctorProfileDto>(
          this.url('USER_SERVICE_URL'),
          `/users/${session.doctorId}/profile`,
          user,
        )
        .catch(() => null),
      user.role === Role.Doctor
        ? this.client.get<AlertDto[]>(
            this.url('ALERT_SERVICE_URL'),
            `/alerts?sessionId=${sessionId}`,
            user,
          )
        : Promise.resolve(null),
    ]);
    const fallbackZone = this.config.get<string>('REPORT_TIME_ZONE', 'UTC');
    return {
      session,
      patient,
      doctor,
      measurements,
      alerts,
      timeZone: timeZone && isValidTimeZone(timeZone) ? timeZone : fallbackZone,
      generatedAt: new Date(),
    };
  }

  async pdf(sessionId: string, user: AuthUser, timeZone?: string): Promise<ReportFile> {
    const data = await this.collect(sessionId, user, timeZone);
    const content = await renderSessionPdf(data);
    await this.record(data, user, ReportKind.Pdf);
    return { fileName: reportFileName(data, 'pdf'), contentType: 'application/pdf', content };
  }

  async excel(sessionId: string, user: AuthUser, timeZone?: string): Promise<ReportFile> {
    const data = await this.collect(sessionId, user, timeZone);
    const content = await renderSessionExcel(data);
    await this.record(data, user, ReportKind.Excel);
    return {
      fileName: reportFileName(data, 'xlsx'),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      content,
    };
  }

  async email(sessionId: string, user: AuthUser, timeZone?: string): Promise<void> {
    const data = await this.collect(sessionId, user, timeZone);
    // The patient's copy: no alert table.
    const pdf = await renderSessionPdf({ ...data, alerts: null });
    await this.mailer.send(data, pdf);
    await this.record(data, user, ReportKind.Email, data.patient.email);
  }

  private async record(
    data: ReportData,
    user: AuthUser,
    kind: ReportKind,
    sentTo: string | null = null,
  ): Promise<void> {
    await this.log.insert({
      sessionId: data.session.id,
      patientId: data.patient.id,
      requestedBy: user.id,
      requestedByRole: user.role,
      kind,
      sentTo,
    });
  }

  private url(key: Parameters<typeof serviceUrl>[1]): string {
    return serviceUrl(this.config, key);
  }
}
