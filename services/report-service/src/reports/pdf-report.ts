import PDFDocument from 'pdfkit';
import {
  ROLE_LABELS,
  SESSION_STATUS_LABELS,
  ageOn,
  formatDuration,
  fullName,
  type MetricStats,
  type VitalKey,
} from '@hypoxy/contracts';
import { formatDateTime, formatTime, type ReportData } from './report-data';

const MARGIN = 40;
const PAGE_WIDTH = 595.28;
const PAGE_BOTTOM = 800;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const ROW_HEIGHT = 16;
const BRAND = '#0d9488';
const MUTED = '#64748b';
const BORDER = '#cbd5e1';
/** Longer sessions keep the full data in the Excel export. */
export const PDF_MAX_MEASUREMENTS = 1000;

type Doc = PDFKit.PDFDocument;

/** Standard PDF fonts have no subscript digits: write SpO2, not SpO₂. */
const PDF_LABELS: Record<Exclude<VitalKey, 'o2Percentage'>, string> = {
  spo2: 'SpO2',
  heartRate: 'Heart rate',
  respiratoryRate: 'Respiratory rate',
  tidalVolume: 'Tidal volume',
};

const UNITS: Record<Exclude<VitalKey, 'o2Percentage'>, string> = {
  spo2: '%',
  heartRate: 'bpm',
  respiratoryRate: '/min',
  tidalVolume: 'mL',
};

function num(value: number | null | undefined, decimals = 1): string {
  return value === null || value === undefined ? '-' : value.toFixed(decimals);
}

export function renderSessionPdf(data: ReportData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      margin: MARGIN,
      size: 'A4',
      info: { Title: 'Hypoxy session report' },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const { session, patient, doctor, timeZone } = data;
    let y = MARGIN;

    doc
      .font('Helvetica-Bold')
      .fontSize(16)
      .fillColor(BRAND)
      .text('Hypoxy session report', MARGIN, y);
    y += 22;
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor(MUTED)
      .text(`Generated ${formatDateTime(data.generatedAt, timeZone)} (${timeZone})`, MARGIN, y);
    y += 22;

    y = section(doc, 'Patient', y);
    y = keyValues(
      doc,
      [
        ['Name', fullName(patient)],
        ['Card number', patient.cardNumber],
        [
          'Date of birth',
          `${patient.dateOfBirth} (age ${ageOn(patient.dateOfBirth, data.generatedAt)})`,
        ],
        ['Height / weight', `${num(patient.height, 0)} cm / ${num(patient.weight)} kg`],
        [
          'Baselines',
          `HR ${num(patient.baselineHeartRate, 0)} bpm, RR ${num(patient.baselineRespiratoryRate)} /min, TV ${num(patient.baselineTidalVolume, 0)} mL`,
        ],
      ],
      y,
    );
    y += 12;

    y = section(doc, 'Session', y);
    const sessionRows: [string, string][] = [
      ['Status', SESSION_STATUS_LABELS[session.status]],
      ['Started', formatDateTime(session.startedAt, timeZone)],
      ['Ended', session.endedAt ? formatDateTime(session.endedAt, timeZone) : '-'],
      ['Inhaled O2', session.o2Percentage === null ? '-' : `${num(session.o2Percentage)} %`],
    ];
    if (doctor)
      sessionRows.push([
        ROLE_LABELS.doctor,
        `${fullName(doctor)}${doctor.specialization ? `, ${doctor.specialization}` : ''}`,
      ]);
    y = keyValues(doc, sessionRows, y);
    y += 12;

    if (session.summary) {
      const summary = session.summary;
      y = ensureSpace(doc, y, 160);
      y = section(doc, 'Summary', y);
      y = keyValues(
        doc,
        [
          ['Duration', formatDuration(summary.durationSeconds)],
          ['Measurements', String(summary.totalMeasurements)],
          ['Critical alerts', String(summary.alertCount)],
        ],
        y,
      );
      y += 8;
      y = statsTable(doc, summary, y);
      y += 12;
    }

    if (session.conclusion || session.notes) {
      y = ensureSpace(doc, y, 80);
      y = section(doc, 'Conclusion and notes', y);
      const rows: [string, string][] = [];
      if (session.conclusion) rows.push(['Conclusion', session.conclusion]);
      if (session.notes) rows.push(["Doctor's note", session.notes]);
      y = keyValues(doc, rows, y);
    }

    if (data.measurements.length > 0) {
      doc.addPage();
      y = MARGIN;
      const shown = data.measurements.slice(0, PDF_MAX_MEASUREMENTS);
      const title =
        shown.length < data.measurements.length
          ? `Measurements (first ${shown.length} of ${data.measurements.length}; the Excel export has all of them)`
          : `Measurements (${shown.length})`;
      y = section(doc, title, y);
      const headers = ['#', 'Time', 'SpO2 %', 'HR bpm', 'RR /min', 'TV mL', 'O2 %'];
      const widths = [36, 95, 70, 70, 70, 87, 87];
      y = tableHeader(doc, headers, widths, y);
      shown.forEach((m, index) => {
        if (y + ROW_HEIGHT > PAGE_BOTTOM) {
          doc.addPage();
          y = tableHeader(doc, headers, widths, MARGIN);
        }
        y = tableRow(
          doc,
          [
            String(index + 1),
            formatTime(m.createdAt, timeZone),
            num(m.spo2),
            num(m.heartRate, 0),
            num(m.respiratoryRate),
            num(m.tidalVolume, 0),
            num(m.o2Percentage),
          ],
          widths,
          y,
        );
      });
    }

    if (data.alerts && data.alerts.length > 0) {
      doc.addPage();
      y = section(doc, `Critical alerts (${data.alerts.length})`, MARGIN);
      const headers = ['#', 'Time', 'Reasons'];
      const widths = [36, 95, CONTENT_WIDTH - 131];
      y = tableHeader(doc, headers, widths, y);
      [...data.alerts].reverse().forEach((alert, index) => {
        const cells = [
          String(index + 1),
          formatTime(alert.createdAt, timeZone),
          alert.reasons.join('\n') || '-',
        ];
        const height = rowHeight(doc, cells, widths);
        if (y + height > PAGE_BOTTOM) {
          doc.addPage();
          y = tableHeader(doc, headers, widths, MARGIN);
        }
        y = tableRow(doc, cells, widths, y, height);
      });
    }

    doc.end();
  });
}

function section(doc: Doc, title: string, y: number): number {
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text(title, MARGIN, y);
  const lineY = y + 15;
  doc
    .moveTo(MARGIN, lineY)
    .lineTo(MARGIN + CONTENT_WIDTH, lineY)
    .lineWidth(1)
    .strokeColor(BRAND)
    .stroke();
  return lineY + 6;
}

function ensureSpace(doc: Doc, y: number, needed: number): number {
  if (y + needed <= PAGE_BOTTOM) return y;
  doc.addPage();
  return MARGIN;
}

function keyValues(doc: Doc, rows: [string, string][], startY: number): number {
  const labelWidth = 130;
  let y = startY;
  for (const [label, value] of rows) {
    doc.font('Helvetica').fontSize(9);
    const height = Math.max(
      ROW_HEIGHT,
      doc.heightOfString(value, { width: CONTENT_WIDTH - labelWidth - 8 }) + 6,
    );
    y = ensureSpace(doc, y, height);
    doc.fillColor(MUTED).text(label, MARGIN, y + 3, { width: labelWidth - 8 });
    doc
      .fillColor('#0f172a')
      .text(value, MARGIN + labelWidth, y + 3, { width: CONTENT_WIDTH - labelWidth - 8 });
    y += height;
    doc
      .moveTo(MARGIN, y)
      .lineTo(MARGIN + CONTENT_WIDTH, y)
      .lineWidth(0.5)
      .strokeColor(BORDER)
      .stroke();
  }
  return y;
}

function statsTable(
  doc: Doc,
  summary: Record<keyof typeof PDF_LABELS, MetricStats>,
  startY: number,
): number {
  const headers = ['Vital', 'Average', 'Minimum', 'Maximum'];
  const widths = [CONTENT_WIDTH - 3 * 100, 100, 100, 100];
  let y = tableHeader(doc, headers, widths, startY);
  for (const key of Object.keys(PDF_LABELS) as (keyof typeof PDF_LABELS)[]) {
    const stats = summary[key];
    const decimals = key === 'heartRate' || key === 'tidalVolume' ? 0 : 1;
    y = tableRow(
      doc,
      [
        `${PDF_LABELS[key]} (${UNITS[key]})`,
        num(stats.avg, decimals),
        num(stats.min, decimals),
        num(stats.max, decimals),
      ],
      widths,
      y,
    );
  }
  return y;
}

function tableHeader(doc: Doc, headers: string[], widths: number[], y: number): number {
  const total = widths.reduce((sum, width) => sum + width, 0);
  doc.rect(MARGIN, y, total, ROW_HEIGHT).fill('#f1f5f9');
  let x = MARGIN;
  headers.forEach((header, index) => {
    const width = widths[index] ?? 0;
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#0f172a')
      .text(header, x + 4, y + 4, { width: width - 8, lineBreak: false });
    x += width;
  });
  return y + ROW_HEIGHT;
}

function rowHeight(doc: Doc, cells: string[], widths: number[]): number {
  doc.font('Helvetica').fontSize(8.5);
  return cells.reduce(
    (max, cell, index) =>
      Math.max(max, doc.heightOfString(cell, { width: (widths[index] ?? 0) - 8 }) + 6),
    ROW_HEIGHT,
  );
}

function tableRow(
  doc: Doc,
  cells: string[],
  widths: number[],
  y: number,
  height = ROW_HEIGHT,
): number {
  const total = widths.reduce((sum, width) => sum + width, 0);
  let x = MARGIN;
  cells.forEach((cell, index) => {
    const width = widths[index] ?? 0;
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#0f172a')
      .text(cell, x + 4, y + 4, { width: width - 8, lineBreak: height > ROW_HEIGHT });
    x += width;
  });
  const bottom = y + height;
  doc
    .moveTo(MARGIN, bottom)
    .lineTo(MARGIN + total, bottom)
    .lineWidth(0.5)
    .strokeColor(BORDER)
    .stroke();
  return bottom;
}
