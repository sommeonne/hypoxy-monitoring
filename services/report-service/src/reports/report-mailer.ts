import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { fullName } from '@hypoxy/contracts';
import { escapeHtml, formatLongDate, reportFileName, type ReportData } from './report-data';

export function buildReportEmail(data: ReportData): {
  subject: string;
  html: string;
  text: string;
} {
  const date = formatLongDate(data.session.startedAt, data.timeZone);
  const name = escapeHtml(fullName(data.patient));
  const conclusion = data.session.conclusion ? escapeHtml(data.session.conclusion) : null;
  const doctor = data.doctor ? escapeHtml(`Dr. ${fullName(data.doctor)}`) : 'Your doctor';
  return {
    subject: `Your hypoxy session report, ${date}`,
    text: [
      `Dear ${fullName(data.patient)},`,
      '',
      `The report for your session on ${date} is attached.`,
      data.session.conclusion ? `Conclusion: ${data.session.conclusion}` : '',
      '',
      data.doctor ? `Dr. ${fullName(data.doctor)}` : '',
    ]
      .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
      .join('\n'),
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a">
  <h2 style="color:#0d9488;margin:0 0 4px">Hypoxy session report</h2>
  <p style="color:#64748b;margin:0 0 20px;font-size:14px">${escapeHtml(date)}</p>
  <p>Dear <strong>${name}</strong>,</p>
  <p>The report for your session on <strong>${escapeHtml(date)}</strong> is attached as a PDF.</p>
  ${conclusion ? `<p style="font-size:14px;color:#64748b">Conclusion: <strong style="color:#0f172a">${conclusion}</strong></p>` : ''}
  <p style="margin-top:24px">${doctor}</p>
</div>`,
  };
}

@Injectable()
export class ReportMailer {
  private readonly logger = new Logger(ReportMailer.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    const user = config.get<string>('SMTP_USER');
    this.from = config.get<string>('SMTP_FROM') ?? user ?? 'Hypoxy <no-reply@hypoxy.local>';
    this.transporter = host
      ? createTransport({
          host,
          port: Number(config.get<string>('SMTP_PORT', '587')),
          secure: config.get<string>('SMTP_SECURE') === 'true',
          auth: user ? { user, pass: config.get<string>('SMTP_PASS', '') } : undefined,
        })
      : null;
  }

  async send(data: ReportData, pdf: Buffer): Promise<void> {
    if (!this.transporter) {
      // SMTP_HOST is empty. Say so in the log, and keep the configuration out of the answer.
      this.logger.warn('Report email requested, but SMTP_HOST is not set');
      throw new ServiceUnavailableException(
        'Email is not set up on this server yet. Download the PDF instead.',
      );
    }
    const message = buildReportEmail(data);
    await this.transporter.sendMail({
      from: this.from,
      to: data.patient.email,
      subject: message.subject,
      text: message.text,
      html: message.html,
      attachments: [
        { filename: reportFileName(data, 'pdf'), content: pdf, contentType: 'application/pdf' },
      ],
    });
    this.logger.log({ sessionId: data.session.id }, 'Report email sent');
  }
}
