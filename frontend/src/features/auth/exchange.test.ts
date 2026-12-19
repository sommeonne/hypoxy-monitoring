import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse } from '@/test/fixtures';
import { exchangeOnce } from './exchange';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('exchangeOnce', () => {
  it('sends one request for a code, even when asked twice (React StrictMode)', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ accessToken: 'token' }));
    vi.stubGlobal('fetch', fetchMock);

    const [first, second] = await Promise.all([exchangeOnce('code-1'), exchangeOnce('code-1')]);
    expect(first).toEqual({ accessToken: 'token' });
    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
