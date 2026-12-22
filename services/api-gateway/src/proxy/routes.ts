import type { ServiceUrlKey } from '@hypoxy/nest-common';

/** Which service owns which `/api` prefix. */
export const ROUTES: readonly { prefix: string; service: ServiceUrlKey }[] = [
  { prefix: '/api/auth', service: 'USER_SERVICE_URL' },
  { prefix: '/api/users', service: 'USER_SERVICE_URL' },
  { prefix: '/api/specializations', service: 'USER_SERVICE_URL' },
  { prefix: '/api/patients', service: 'PATIENT_SERVICE_URL' },
  { prefix: '/api/groups', service: 'PATIENT_SERVICE_URL' },
  { prefix: '/api/sessions', service: 'SESSION_SERVICE_URL' },
  { prefix: '/api/bookings', service: 'SESSION_SERVICE_URL' },
  { prefix: '/api/schedule', service: 'SESSION_SERVICE_URL' },
  { prefix: '/api/payments', service: 'PAYMENT_SERVICE_URL' },
  { prefix: '/api/device', service: 'DEVICE_SERVICE_URL' },
  { prefix: '/api/analysis', service: 'ANALYSIS_SERVICE_URL' },
  { prefix: '/api/alerts', service: 'ALERT_SERVICE_URL' },
  { prefix: '/api/reports', service: 'REPORT_SERVICE_URL' },
];

/** Sign-in routes. Everything else needs a valid access token, except the webhook. */
const PUBLIC_PREFIX = '/api/auth';
/** The payment provider has no token. payment-service checks its signature. */
const WEBHOOK_PATH = '/api/payments/webhook';

/** Headers a client must never set itself: the gateway owns them. */
export const TRUSTED_HEADERS = [
  'authorization',
  'x-internal-token',
  'x-user-id',
  'x-user-role',
  'x-patient-id',
] as const;

function matches(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function resolveRoute(path: string): ServiceUrlKey | null {
  return ROUTES.find((route) => matches(path, route.prefix))?.service ?? null;
}

export function isPublicPath(path: string, method = 'GET'): boolean {
  return matches(path, PUBLIC_PREFIX) || (path === WEBHOOK_PATH && method === 'POST');
}

/**
 * Blocks service-to-service routes and paths that try to reach them with dot segments or
 * encoded slashes.
 */
export function isForbiddenPath(path: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path).toLowerCase();
  } catch {
    return true;
  }
  if (decoded.includes('\\')) return true;
  const segments = decoded.split('/');
  return segments.some((segment) => segment === '..' || segment === '.' || segment === 'internal');
}
