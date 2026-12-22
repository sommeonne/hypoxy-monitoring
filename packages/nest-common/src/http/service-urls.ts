import type { ConfigService } from '@nestjs/config';

export const SERVICE_URL_DEFAULTS = {
  USER_SERVICE_URL: 'http://user-service:3007',
  DEVICE_SERVICE_URL: 'http://device-service:3001',
  PATIENT_SERVICE_URL: 'http://patient-service:3002',
  ANALYSIS_SERVICE_URL: 'http://analysis-service:3003',
  ALERT_SERVICE_URL: 'http://alert-service:3004',
  SESSION_SERVICE_URL: 'http://session-service:3005',
  REPORT_SERVICE_URL: 'http://report-service:3006',
  PAYMENT_SERVICE_URL: 'http://payment-service:3008',
} as const;

export type ServiceUrlKey = keyof typeof SERVICE_URL_DEFAULTS;

export function serviceUrl(config: ConfigService, key: ServiceUrlKey): string {
  return config.get<string>(key) ?? SERVICE_URL_DEFAULTS[key];
}
