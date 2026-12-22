import type { Row, Sheet } from 'write-excel-file/node' with { 'resolution-mode': 'import' };
import {
  SESSION_STATUS_LABELS,
  formatDuration,
  fullName,
  type MetricStats,
} from '@hypoxy/contracts';
import { formatDateTime, type ReportData } from './report-data';

const DATE_FORMAT = 'yyyy-mm-dd hh:mm:ss';
const header = (value: string): Row[number] => ({ value, fontWeight: 'bold' });
const numberCell = (value: number | null): Row[number] =>
  value === null ? null : { value, type: Number };
const dateCell = (iso: string): Row[number] => ({
  value: new Date(iso),
  type: Date,
  format: DATE_FORMAT,
});

/** Sheets of the Excel export. Pure, so it is testable without writing a file. */
export function buildWorkbook(data: ReportData): Sheet<Buffer>[] {
  const { session, patient, timeZone } = data;
  const summary = session.summary;
  const summaryRows: [string, string | number | null][] = [
    ['Patient', fullName(patient)],
    ['Card number', patient.cardNumber],
    ['Status', SESSION_STATUS_LABELS[session.status]],
    [`Started (${timeZone})`, formatDateTime(session.startedAt, timeZone)],
    [`Ended (${timeZone})`, session.endedAt ? formatDateTime(session.endedAt, timeZone) : null],
    ['Inhaled O2 (%)', session.o2Percentage],
    ['Duration', summary ? formatDuration(summary.durationSeconds) : null],
    ['Measurements', summary?.totalMeasurements ?? data.measurements.length],
    ['Critical alerts', summary?.alertCount ?? data.alerts?.length ?? null],
    ['SpO2 avg / min / max (%)', summary ? triple(summary.spo2) : null],
    ['Heart rate avg / min / max (bpm)', summary ? triple(summary.heartRate) : null],
    ['Respiratory rate avg / min / max (/min)', summary ? triple(summary.respiratoryRate) : null],
    ['Tidal volume avg / min / max (mL)', summary ? triple(summary.tidalVolume) : null],
    ['Conclusion', session.conclusion],
    ["Doctor's note", session.notes],
  ];

  const sheets: Sheet<Buffer>[] = [
    {
      sheet: 'Summary',
      columns: [{ width: 40 }, { width: 60 }],
      data: [
        [header('Field'), header('Value')],
        ...summaryRows.map(([label, value]): Row => [
          label,
          typeof value === 'number' ? numberCell(value) : value,
        ]),
      ],
    },
    {
      sheet: 'Measurements',
      stickyRowsCount: 1,
      columns: [
        { width: 22 },
        { width: 10 },
        { width: 16 },
        { width: 22 },
        { width: 18 },
        { width: 15 },
      ],
      data: [
        [
          'Time (UTC)',
          'SpO2 (%)',
          'Heart rate (bpm)',
          'Respiratory rate (/min)',
          'Tidal volume (mL)',
          'Inhaled O2 (%)',
        ].map(header),
        ...data.measurements.map((m): Row => [
          dateCell(m.createdAt),
          numberCell(m.spo2),
          numberCell(m.heartRate),
          numberCell(m.respiratoryRate),
          numberCell(m.tidalVolume),
          numberCell(m.o2Percentage),
        ]),
      ],
    },
  ];

  if (data.alerts) {
    sheets.push({
      sheet: 'Alerts',
      stickyRowsCount: 1,
      columns: [{ width: 22 }, { width: 80 }],
      data: [
        [header('Time (UTC)'), header('Reasons')],
        ...data.alerts.map((alert): Row => [dateCell(alert.createdAt), alert.reasons.join('; ')]),
      ],
    });
  }
  return sheets;
}

function triple(stats: MetricStats): string {
  const show = (value: number | null): string => (value === null ? '-' : String(value));
  return `${show(stats.avg)} / ${show(stats.min)} / ${show(stats.max)}`;
}

export async function renderSessionExcel(data: ReportData): Promise<Buffer> {
  // The package ships ES modules only; a dynamic import loads it from this CommonJS service.
  const { default: writeExcelFile } = await import('write-excel-file/node');
  return writeExcelFile(buildWorkbook(data)).toBuffer();
}
