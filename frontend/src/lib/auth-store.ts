import { isUserRole, type AccessTokenPayload } from '@hypoxy/contracts';

const STORAGE_KEY = 'hypoxy.accessToken';
/** Treat a token as expired a little early, so a request never leaves with a dying token. */
const EXPIRY_LEEWAY_SECONDS = 30;

export interface AuthSession {
  token: string;
  user: AccessTokenPayload;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let cachedToken: string | null | undefined;
let cachedSession: AuthSession | null = null;

function base64UrlDecode(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Reads the claims of a JWT without verifying it. The gateway verifies every request;
 * the browser only needs the claims to choose what to show.
 */
export function decodeAccessToken(token: string): AccessTokenPayload | null {
  const payloadSegment = token.split('.')[1];
  if (!payloadSegment) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(base64UrlDecode(payloadSegment));
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const { sub, role, email, firstName, lastName, patientId, iat, exp } = parsed;
  if (typeof sub !== 'string' || !isUserRole(role) || typeof email !== 'string') return null;
  return {
    sub,
    role,
    email,
    firstName: typeof firstName === 'string' ? firstName : '',
    lastName: typeof lastName === 'string' ? lastName : '',
    ...(typeof patientId === 'string' ? { patientId } : {}),
    ...(typeof iat === 'number' ? { iat } : {}),
    ...(typeof exp === 'number' ? { exp } : {}),
  };
}

export function isExpired(user: AccessTokenPayload, nowMs: number = Date.now()): boolean {
  if (user.exp === undefined) return false;
  return user.exp - EXPIRY_LEEWAY_SECONDS <= nowMs / 1000;
}

function readToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function emit(): void {
  for (const listener of listeners) listener();
}

/** The current session, or null when nobody is signed in or the token has expired. */
export function getSession(): AuthSession | null {
  const token = readToken();
  if (token !== cachedToken) {
    cachedToken = token;
    const user = token ? decodeAccessToken(token) : null;
    cachedSession = token && user ? { token, user } : null;
  }
  if (cachedSession && isExpired(cachedSession.user)) return null;
  return cachedSession;
}

export function getAccessToken(): string | null {
  return getSession()?.token ?? null;
}

/** Stores a new access token. Returns false when the token cannot be read. */
export function setAccessToken(token: string): boolean {
  const user = decodeAccessToken(token);
  if (!user) return false;
  localStorage.setItem(STORAGE_KEY, token);
  emit();
  return true;
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY);
  emit();
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent): void => {
    // Another tab signed in or out.
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
