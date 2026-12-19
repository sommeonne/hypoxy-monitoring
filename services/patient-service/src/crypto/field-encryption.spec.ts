import { createCipheriv, randomBytes } from 'node:crypto';
import {
  decryptField,
  encryptField,
  encryptionKey,
  encrypted,
  resetEncryptionKey,
} from './field-encryption';

const key = Buffer.alloc(32, 7);

describe('field encryption', () => {
  afterEach(() => resetEncryptionKey());

  it('round-trips a value and never stores it in clear text', () => {
    const stored = encryptField('Taras Melnyk', key);
    expect(stored).toMatch(/^v2:/);
    expect(stored).not.toContain('Taras');
    expect(decryptField(stored, key)).toBe('Taras Melnyk');
  });

  it('uses a fresh IV for every value', () => {
    expect(encryptField('same', key)).not.toBe(encryptField('same', key));
  });

  it('detects tampering', () => {
    const stored = encryptField('secret', key);
    const parts = stored.split(':');
    const ciphertext = Buffer.from(parts[3]!, 'base64');
    ciphertext[0] = (ciphertext[0] ?? 0) ^ 1;
    parts[3] = ciphertext.toString('base64');
    expect(() => decryptField(parts.join(':'), key)).toThrow();
  });

  it('still reads the older CBC format', () => {
    const iv = randomBytes(16);
    const cipher = createCipheriv('aes-256-cbc', key, iv);
    const legacy = `${iv.toString('hex')}:${Buffer.concat([cipher.update('legacy', 'utf8'), cipher.final()]).toString('hex')}`;
    expect(decryptField(legacy, key)).toBe('legacy');
  });

  it('rejects a malformed key and requires one in production', () => {
    expect(() => encryptionKey({ ENCRYPTION_KEY: 'short' })).toThrow('64 hex characters');
    resetEncryptionKey();
    expect(() => encryptionKey({ NODE_ENV: 'production' })).toThrow();
    resetEncryptionKey();
    expect(encryptionKey({ NODE_ENV: 'development' })).toHaveLength(32);
    resetEncryptionKey();
    expect(encryptionKey({ NODE_ENV: 'development', ENCRYPTION_KEY: '' })).toHaveLength(32);
  });

  it('maps empty values to null in the transformer', () => {
    expect(encrypted.to('')).toBeNull();
    expect(encrypted.from(null)).toBeNull();
  });
});
