import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { APIRequestContext } from '@playwright/test';
import { USER_ROLES, type AccessTokenPayload, type UserRole } from '@hypoxy/contracts';
import { z } from 'zod';
import { createApi } from './clients';
import { accessTokenPayloadSchema, tokenSchema } from './schemas/auth';

/** One access token per role, written by `specs/auth.setup.ts` and read by the fixtures. */
export type RoleTokens = Record<UserRole, string>;

const TOKENS_FILE = resolve(__dirname, '../../.auth/tokens.json');
const roleTokensSchema = z.strictObject({ admin: z.jwt(), doctor: z.jwt(), patient: z.jwt() });

export function saveTokens(tokens: RoleTokens): void {
  mkdirSync(dirname(TOKENS_FILE), { recursive: true });
  writeFileSync(TOKENS_FILE, JSON.stringify(tokens));
}

/** The saved tokens, or `undefined` when the file is missing or damaged. */
export function readSavedTokens(): RoleTokens | undefined {
  try {
    return roleTokensSchema.parse(JSON.parse(readFileSync(TOKENS_FILE, 'utf8')));
  } catch {
    return undefined;
  }
}

export function loadTokens(): RoleTokens {
  const tokens = readSavedTokens();
  if (!tokens) {
    throw new Error(
      `No access tokens in ${TOKENS_FILE}. The "setup" project writes them: do not run with --no-deps.`,
    );
  }
  return tokens;
}

/** The claims of a JWT. The signature is not checked: that is the gateway's job. */
export function decodeToken(token: string): AccessTokenPayload {
  const payload = token.split('.')[1] ?? '';
  return accessTokenPayloadSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString()));
}

/**
 * The same token with other claims and the old signature, as an attacker without the
 * signing key would forge it.
 */
export function withClaims(token: string, claims: Partial<AccessTokenPayload>): string {
  const [header = '', , signature = ''] = token.split('.');
  const payload = Buffer.from(JSON.stringify({ ...decodeToken(token), ...claims })).toString(
    'base64url',
  );
  return `${header}.${payload}.${signature}`;
}

/**
 * One access token per demo role. A saved token that the server still accepts is kept:
 * nginx allows only 30 sign-in requests a minute, and repeated runs would use them up.
 */
export async function obtainTokens(request: APIRequestContext): Promise<RoleTokens> {
  const saved = readSavedTokens();
  const tokenFor = async (role: UserRole): Promise<string> => {
    const kept = saved?.[role];
    if (kept && (await createApi(request, { token: kept }).users.me()).status === 200) return kept;

    const result = await createApi(request).auth.demoLogin(role);
    const token = tokenSchema.safeParse(result.json);
    if (result.status !== 200 || !token.success) {
      throw new Error(
        `POST /api/auth/demo for "${role}" answered ${result.status} ${result.text}. ` +
          'The stack must run with DEMO_MODE=true. 429 is the sign-in rate limit: wait a minute.',
      );
    }
    return token.data.accessToken;
  };

  const entries: [UserRole, string][] = [];
  for (const role of USER_ROLES) entries.push([role, await tokenFor(role)]);
  return roleTokensSchema.parse(Object.fromEntries(entries));
}
