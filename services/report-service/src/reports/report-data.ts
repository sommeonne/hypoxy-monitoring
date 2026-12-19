import type {
  AlertDto,
  DoctorProfileDto,
  MeasurementDto,
  PatientDto,
  SessionDto,
} from '@hypoxy/contracts';

/** Everything a session report shows. `alerts` is null when a report leaves them out. */
export interface ReportData {
  session: SessionDto;
  patient: PatientDto;
  doctor: DoctorProfileDto | null;
  measurements: MeasurementDto[];
  alerts: AlertDto[] | null;
  /** IANA time zone for the dates in the report. */
  timeZone: string;
  generatedAt: Date;
}

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function formatDateTime(iso: string | Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(iso));
}

export function formatTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(iso));
}

export function formatLongDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(iso));
}

/** `session-2026-12-19-HX-1001.pdf`, safe for a Content-Disposition header. */
export function reportFileName(
  data: Pick<ReportData, 'session' | 'patient'>,
  extension: 'pdf' | 'xlsx',
): string {
  const date = data.session.startedAt.slice(0, 10);
  const card = data.patient.cardNumber.replace(/[^A-Za-z0-9-]/g, '');
  return `session-${date}-${card || 'patient'}.${extension}`;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}
