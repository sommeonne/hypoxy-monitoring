import { ExpiringStore } from './expiring-store';

describe('ExpiringStore', () => {
  it('keeps a value until it expires', () => {
    const store = new ExpiringStore<string>(1000, 10);
    const key = store.add('value', 0);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(store.get(key ?? '', 1000)).toBe('value');
    expect(store.get(key ?? '', 1001)).toBeNull();
  });

  it('gives a value out only once with take', () => {
    const store = new ExpiringStore<string>(1000, 10);
    const key = store.add('value', 0) ?? '';
    expect(store.take(key, 1)).toBe('value');
    expect(store.take(key, 2)).toBeNull();
  });

  it('refuses new values when full, and makes room as old ones expire', () => {
    const store = new ExpiringStore<number>(1000, 2);
    expect(store.add(1, 0)).not.toBeNull();
    expect(store.add(2, 0)).not.toBeNull();
    expect(store.add(3, 0)).toBeNull();
    expect(store.add(3, 1001)).not.toBeNull();
  });
});
