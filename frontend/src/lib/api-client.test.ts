import { afterEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, makeToken, requestUrl } from '@/test/fixtures';
import { ApiError, apiRequest, buildUrl, errorMessageFrom } from './api-client';
import { getSession, setAccessToken } from './auth-store';

const fetchMock = vi.fn<typeof fetch>();

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

function stubFetch(response: Response | Error): void {
  if (response instanceof Error) fetchMock.mockRejectedValue(response);
  else fetchMock.mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
}

function lastRequest(): { url: string; init: RequestInit } {
  const call = fetchMock.mock.calls.at(-1);
  if (!call) throw new Error('fetch was not called');
  return { url: requestUrl(call[0]), init: call[1] ?? {} };
}

describe('buildUrl', () => {
  it('adds the API prefix and skips empty query values', () => {
    expect(
      buildUrl('/patients', { cardNumber: 'HX 1', groupId: undefined, page: 0, empty: '' }),
    ).toBe('/api/patients?cardNumber=HX+1&page=0');
    expect(buildUrl('/users')).toBe('/api/users');
  });
});

describe('errorMessageFrom', () => {
  it('reads NestJS messages', () => {
    expect(errorMessageFrom({ message: 'Card number is taken' }, 'x')).toBe('Card number is taken');
    expect(errorMessageFrom({ message: ['email must be an email', 'phone is short'] }, 'x')).toBe(
      'email must be an email. phone is short',
    );
    expect(errorMessageFrom(null, 'fallback')).toBe('fallback');
    expect(errorMessageFrom({ message: '' }, 'fallback')).toBe('fallback');
  });
});

describe('apiRequest', () => {
  it('sends the access token and a JSON body', async () => {
    const token = makeToken();
    setAccessToken(token);
    stubFetch(jsonResponse({ id: 'x' }, 201));

    await expect(apiRequest('/patients', { method: 'POST', body: { a: 1 } })).resolves.toEqual({
      id: 'x',
    });
    const { url, init } = lastRequest();
    const headers = new Headers(init.headers);
    expect(url).toBe('/api/patients');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('leaves the token out of anonymous requests', async () => {
    setAccessToken(makeToken());
    stubFetch(jsonResponse({ accessToken: 't' }));
    await apiRequest('/auth/demo', { method: 'POST', body: {}, anonymous: true });
    expect(new Headers(lastRequest().init.headers).has('Authorization')).toBe(false);
  });

  it('returns undefined for 204 responses', async () => {
    stubFetch(new Response(null, { status: 204 }));
    await expect(apiRequest('/users/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('throws an ApiError with the server message', async () => {
    stubFetch(
      jsonResponse({ statusCode: 409, message: 'You already have an active session' }, 409),
    );
    await expect(apiRequest('/sessions', { method: 'POST' })).rejects.toEqual(
      new ApiError(409, 'You already have an active session'),
    );
  });

  it('signs the user out when the server answers 401', async () => {
    setAccessToken(makeToken());
    stubFetch(jsonResponse({ message: 'Unauthorized' }, 401));
    await expect(apiRequest('/users/me')).rejects.toBeInstanceOf(ApiError);
    expect(getSession()).toBeNull();
  });

  it('explains a network failure', async () => {
    stubFetch(new TypeError('Failed to fetch'));
    await expect(apiRequest('/users/me')).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('Cannot reach') as unknown,
    });
  });
});
