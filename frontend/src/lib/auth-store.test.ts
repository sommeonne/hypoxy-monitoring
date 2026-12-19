import { UserRole } from '@hypoxy/contracts';
import { describe, expect, it, vi } from 'vitest';
import { makeToken } from '@/test/fixtures';
import {
  clearSession,
  decodeAccessToken,
  getAccessToken,
  getSession,
  isExpired,
  setAccessToken,
  subscribe,
} from './auth-store';

describe('decodeAccessToken', () => {
  it('reads the claims of a token', () => {
    const user = decodeAccessToken(
      makeToken({ role: UserRole.Patient, patientId: 'p-1', firstName: 'Тарас' }),
    );
    expect(user).toMatchObject({
      sub: 'user-1',
      role: 'patient',
      patientId: 'p-1',
      firstName: 'Тарас',
    });
  });

  it('rejects tokens that are not JWTs or carry an unknown role', () => {
    expect(decodeAccessToken('not-a-token')).toBeNull();
    expect(decodeAccessToken('a.%%%.c')).toBeNull();
    expect(decodeAccessToken(makeToken({ role: 'service' as UserRole }))).toBeNull();
  });
});

describe('isExpired', () => {
  it('treats a token as expired 30 seconds early', () => {
    const now = 1_000_000_000_000;
    expect(
      isExpired(
        { sub: 'a', role: 'doctor', email: '', firstName: '', lastName: '', exp: now / 1000 + 20 },
        now,
      ),
    ).toBe(true);
    expect(
      isExpired(
        { sub: 'a', role: 'doctor', email: '', firstName: '', lastName: '', exp: now / 1000 + 60 },
        now,
      ),
    ).toBe(false);
    expect(
      isExpired({ sub: 'a', role: 'doctor', email: '', firstName: '', lastName: '' }, now),
    ).toBe(false);
  });
});

describe('session store', () => {
  it('stores, reads and clears the session, and tells subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    const token = makeToken();

    expect(setAccessToken(token)).toBe(true);
    expect(getAccessToken()).toBe(token);
    expect(getSession()?.user.email).toBe('doctor@example.com');
    expect(listener).toHaveBeenCalledTimes(1);

    clearSession();
    expect(getSession()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it('refuses a token it cannot read', () => {
    expect(setAccessToken('garbage')).toBe(false);
    expect(getSession()).toBeNull();
  });

  it('returns no session for an expired token', () => {
    setAccessToken(makeToken({ exp: Math.floor(Date.now() / 1000) - 10 }));
    expect(getSession()).toBeNull();
  });

  it('keeps the same object between reads, as useSyncExternalStore needs', () => {
    setAccessToken(makeToken());
    expect(getSession()).toBe(getSession());
  });
});
