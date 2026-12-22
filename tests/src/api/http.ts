import type { APIRequestContext, APIResponse } from '@playwright/test';

/**
 * What every API client method returns. `json` is the parsed body, or `undefined` when the
 * body is empty (204) or is not JSON (an nginx error page).
 */
export interface ApiResult {
  status: number;
  text: string;
  json: unknown;
}

/** Who a request is sent as. Without a token no `Authorization` header is sent at all. */
export interface Identity {
  token?: string;
  /** Extra headers, for tests that try to forge an identity. */
  headers?: Record<string, string>;
}

type Query = Record<string, string | number | boolean>;

/** Reads a response without asserting and without throwing on an error status. */
export async function toApiResult(response: APIResponse): Promise<ApiResult> {
  const text = await response.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { status: response.status(), text, json };
}

/**
 * Sends requests to the gateway under `/api` as one identity. The clients share it, so the
 * token and the headers are set in one place.
 */
export class Http {
  constructor(
    private readonly request: APIRequestContext,
    private readonly identity: Identity = {},
  ) {}

  private headers(): Record<string, string> {
    const { token, headers } = this.identity;
    return { ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }), ...headers };
  }

  async get(path: string, params?: Query): Promise<ApiResult> {
    return toApiResult(await this.request.get(`/api${path}`, { headers: this.headers(), params }));
  }

  async post(path: string, data?: object): Promise<ApiResult> {
    return toApiResult(await this.request.post(`/api${path}`, { headers: this.headers(), data }));
  }

  async put(path: string, data?: object): Promise<ApiResult> {
    return toApiResult(await this.request.put(`/api${path}`, { headers: this.headers(), data }));
  }

  async patch(path: string, data?: object): Promise<ApiResult> {
    return toApiResult(await this.request.patch(`/api${path}`, { headers: this.headers(), data }));
  }

  async delete(path: string): Promise<ApiResult> {
    return toApiResult(await this.request.delete(`/api${path}`, { headers: this.headers() }));
  }
}
