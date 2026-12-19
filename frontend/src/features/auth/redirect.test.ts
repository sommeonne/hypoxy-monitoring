import { describe, expect, it } from 'vitest';
import { rememberReturnPath, safeReturnPath, takeReturnPath } from './redirect';

describe('return path', () => {
  it('accepts only paths inside the app', () => {
    expect(safeReturnPath('/patients/1?tab=x')).toBe('/patients/1?tab=x');
    expect(safeReturnPath('https://evil.example')).toBeNull();
    expect(safeReturnPath('//evil.example')).toBeNull();
    expect(safeReturnPath('/\\evil.example')).toBeNull();
    expect(safeReturnPath('/login')).toBeNull();
    expect(safeReturnPath(42)).toBeNull();
  });

  it('is read once', () => {
    rememberReturnPath('/me/sessions');
    expect(takeReturnPath()).toBe('/me/sessions');
    expect(takeReturnPath()).toBeNull();
  });
});
