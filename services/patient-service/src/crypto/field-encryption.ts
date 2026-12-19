import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { ValueTransformer } from 'typeorm';

const VERSION = 'v2';
const IV_BYTES = 12;
/** Development key, used only when ENCRYPTION_KEY is missing outside production. */
const DEV_KEY_HEX = '6879706f78792d6465762d656e6372797074696f6e2d6b65792d3332627974';

let cachedKey: Buffer | null = null;

/** Reads ENCRYPTION_KEY (64 hex chars = 32 bytes) once, on first use. */
export function encryptionKey(env: NodeJS.ProcessEnv = process.env): Buffer {
  if (cachedKey) return cachedKey;
  // An empty value (for example `ENCRYPTION_KEY=` in .env) counts as missing.
  const trimmed = env.ENCRYPTION_KEY?.trim();
  const configured = trimmed === '' ? undefined : trimmed;
  const raw =
    configured ?? (env.NODE_ENV === 'production' ? undefined : DEV_KEY_HEX.padEnd(64, '0'));
  if (!raw || !/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error(
      'ENCRYPTION_KEY must be 64 hex characters (32 bytes). Generate one with `openssl rand -hex 32`.',
    );
  }
  cachedKey = Buffer.from(raw, 'hex');
  return cachedKey;
}

/** For tests: forget the cached key. */
export function resetEncryptionKey(): void {
  cachedKey = null;
}

/** AES-256-GCM: confidentiality and integrity. Output: `v2:<iv>:<tag>:<ciphertext>`, base64. */
export function encryptField(plain: string, key = encryptionKey()): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString('base64'),
    tag.toString('base64'),
    ciphertext.toString('base64'),
  ].join(':');
}

/** Decrypts v2 values and the older AES-256-CBC `<iv hex>:<ciphertext hex>` format. */
export function decryptField(stored: string, key = encryptionKey()): string {
  const parts = stored.split(':');
  if (parts[0] === VERSION && parts.length === 4) {
    const [, iv = '', tag = '', ciphertext = ''] = parts;
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  }
  if (parts.length === 2) {
    const [iv = '', ciphertext = ''] = parts;
    const decipher = createDecipheriv('aes-256-cbc', key, Buffer.from(iv, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertext, 'hex')),
      decipher.final(),
    ]).toString('utf8');
  }
  throw new Error('Unknown encrypted field format');
}

/** TypeORM transformer that keeps the column encrypted at rest. */
export const encrypted: ValueTransformer = {
  to: (value: string | null | undefined): string | null => (value ? encryptField(value) : null),
  from: (value: string | null): string | null => (value ? decryptField(value) : null),
};
