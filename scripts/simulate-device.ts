/**
 * Device simulator. It signs in as the doctor and streams readings into the doctor's live
 * session. Start a session in the app first: the simulator waits until one is live and uses
 * the O₂ setting of that session.
 *
 *   npm run simulate                        # demo doctor, http://localhost
 *   GATEWAY_URL=http://localhost:5173 npm run simulate
 *   SIM_TOKEN=<access token> npm run simulate   # any doctor account
 */
import {
  O2_SETTING_RANGE,
  UserRole,
  evaluateVitals,
  type MeasurementInput,
  type SessionDto,
  type TokenResponse,
} from '@hypoxy/contracts';

const GATEWAY_URL = (process.env.GATEWAY_URL ?? 'http://localhost').replace(/\/$/, '');
const INTERVAL_MS = Number(process.env.INTERVAL_MS ?? 2000);
const POLL_MS = 3000;

const color = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
} as const;

const time = (): string => new Date().toTimeString().slice(0, 8);
const log = (symbol: string, message: string): void => {
  console.log(`${color.dim}[${time()}]${color.reset} ${symbol} ${message}`);
};

type Range = readonly [number, number];
interface ProfileRow {
  o2: number;
  spo2: Range;
  hr: Range;
  rr: Range;
  tv: Range;
}

/** Typical response at each O₂ level, from 21 % (room air) down to 9 %. */
const PROFILE: readonly ProfileRow[] = [
  { o2: 21, spo2: [96, 99], hr: [60, 80], rr: [12, 16], tv: [450, 550] },
  { o2: 19, spo2: [94, 97], hr: [65, 82], rr: [12, 17], tv: [460, 560] },
  { o2: 17, spo2: [93, 96], hr: [70, 85], rr: [13, 17], tv: [470, 570] },
  { o2: 16, spo2: [91, 94], hr: [75, 90], rr: [14, 18], tv: [480, 580] },
  { o2: 15, spo2: [89, 93], hr: [80, 95], rr: [15, 19], tv: [490, 600] },
  { o2: 14, spo2: [87, 91], hr: [85, 100], rr: [16, 20], tv: [500, 620] },
  { o2: 13, spo2: [84, 89], hr: [90, 105], rr: [17, 22], tv: [520, 640] },
  { o2: 12, spo2: [81, 87], hr: [95, 110], rr: [18, 24], tv: [540, 670] },
  { o2: 11, spo2: [78, 84], hr: [100, 118], rr: [20, 26], tv: [560, 710] },
  { o2: 10, spo2: [75, 81], hr: [105, 125], rr: [22, 28], tv: [580, 750] },
  { o2: 9, spo2: [70, 77], hr: [110, 130], rr: [25, 32], tv: [600, 780] },
];

export function profileFor(o2: number): ProfileRow {
  const first = PROFILE[0];
  const last = PROFILE[PROFILE.length - 1];
  if (!first || !last) throw new Error('Empty profile');
  if (o2 >= first.o2) return first;
  if (o2 <= last.o2) return last;
  const upperIndex = PROFILE.findIndex((row) => row.o2 <= o2);
  const upper = PROFILE[upperIndex];
  const lower = PROFILE[upperIndex - 1];
  if (!upper || !lower) return first;
  const t = (lower.o2 - o2) / (lower.o2 - upper.o2);
  const lerp = (a: Range, b: Range): Range => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return {
    o2,
    spo2: lerp(lower.spo2, upper.spo2),
    hr: lerp(lower.hr, upper.hr),
    rr: lerp(lower.rr, upper.rr),
    tv: lerp(lower.tv, upper.tv),
  };
}

const clamp = (value: number, [min, max]: Range): number => Math.min(max, Math.max(min, value));
const walk = (value: number, step: number, range: Range): number =>
  clamp(value + (Math.random() - 0.5) * 2 * step, range);
const mid = ([min, max]: Range): number => (min + max) / 2;
const round = (value: number, decimals: number): number =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;

class Patient {
  private spo2: number;
  private heartRate: number;
  private respiratoryRate: number;
  private tidalVolume: number;
  private o2: number;

  constructor(private readonly setO2: number) {
    const row = profileFor(setO2);
    this.spo2 = row.spo2[1];
    this.heartRate = row.hr[0];
    this.respiratoryRate = row.rr[0];
    this.tidalVolume = row.tv[0];
    this.o2 = setO2;
  }

  next(): MeasurementInput {
    const row = profileFor(this.setO2);
    // Drift toward the middle of the range, with noise: the body adapts over a few minutes.
    this.spo2 = walk(this.spo2 + (mid(row.spo2) - this.spo2) * 0.05, 0.6, row.spo2);
    this.heartRate = walk(this.heartRate + (mid(row.hr) - this.heartRate) * 0.05, 2, row.hr);
    this.respiratoryRate = walk(
      this.respiratoryRate + (mid(row.rr) - this.respiratoryRate) * 0.05,
      0.4,
      row.rr,
    );
    this.tidalVolume = walk(this.tidalVolume + (mid(row.tv) - this.tidalVolume) * 0.05, 12, row.tv);
    this.o2 = walk(this.o2, 0.2, [this.setO2 - 0.5, this.setO2 + 0.5]);
    return {
      spo2: round(this.spo2, 1),
      heartRate: Math.round(this.heartRate),
      respiratoryRate: round(this.respiratoryRate, 1),
      tidalVolume: Math.round(this.tidalVolume),
      o2Percentage: round(this.o2, 1),
    };
  }
}

/** Calls the gateway. The body is the parsed JSON, or null for 204. */
async function api(
  path: string,
  init: RequestInit & { token?: string } = {},
): Promise<{ status: number; body: unknown }> {
  const { token, headers, ...rest } = init;
  const response = await fetch(`${GATEWAY_URL}/api${path}`, {
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers as Record<string, string> | undefined),
    },
  });
  if (response.status === 204) return { status: 204, body: null };
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status} ${text}`);
  return { status: response.status, body: text ? (JSON.parse(text) as unknown) : null };
}

async function signIn(): Promise<string> {
  if (process.env.SIM_TOKEN) return process.env.SIM_TOKEN;
  const { body } = (await api('/auth/demo', {
    method: 'POST',
    body: JSON.stringify({ role: UserRole.Doctor }),
  })) as { body: TokenResponse | null };
  if (!body)
    throw new Error('Demo sign-in returned no token. Set SIM_TOKEN, or turn on DEMO_MODE.');
  return body.accessToken;
}

async function waitForSession(token: string): Promise<SessionDto> {
  let waiting = false;
  for (;;) {
    const { body } = (await api('/sessions/active', { token })) as { body: SessionDto[] | null };
    const session = body?.[0];
    if (session) return session;
    if (!waiting) {
      log(
        `${color.yellow}…${color.reset}`,
        'No live session. Start one in the app; the simulator waits for it.',
      );
      waiting = true;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

async function stream(token: string, session: SessionDto): Promise<void> {
  const setO2 = clamp(session.o2Percentage ?? 14, [O2_SETTING_RANGE.min, O2_SETTING_RANGE.max]);
  const patient = new Patient(setO2);
  log(
    `${color.cyan}▶${color.reset}`,
    `${color.bold}Streaming into session ${session.id}${color.reset} at O₂ ${setO2}%`,
  );
  for (;;) {
    const reading = patient.next();
    const { status } = await api('/device/measurements', {
      method: 'POST',
      token,
      body: JSON.stringify(reading),
    });
    if (status === 204) {
      log(`${color.yellow}■${color.reset}`, 'The session has ended.');
      return;
    }
    const critical = evaluateVitals(reading).length > 0;
    log(
      critical ? `${color.red}!${color.reset}` : `${color.green}✓${color.reset}`,
      `SpO₂ ${reading.spo2}%  HR ${reading.heartRate}  RR ${reading.respiratoryRate}  TV ${reading.tidalVolume ?? '-'} mL  O₂ ${reading.o2Percentage ?? '-'}%`,
    );
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
  }
}

async function main(): Promise<void> {
  log(
    `${color.cyan}●${color.reset}`,
    `Hypoxy device simulator → ${GATEWAY_URL}. Press Ctrl+C to stop.`,
  );
  const token = await signIn();
  for (;;) {
    const session = await waitForSession(token);
    await stream(token, session);
  }
}

process.on('SIGINT', () => {
  console.log(`\n${color.dim}Simulator stopped.${color.reset}`);
  process.exit(0);
});

main().catch((error: unknown) => {
  log(`${color.red}✗${color.reset}`, error instanceof Error ? error.message : String(error));
  process.exit(1);
});
