import type { ApiResult, Http } from '@api/http';

/**
 * A GET on any path under `/api`, for tests of the gateway itself: paths that no service
 * owns and service-to-service paths that must stay closed.
 */
export class GatewayClient {
  constructor(private readonly http: Http) {}

  /** GET /api{path}. `path` starts with a slash. */
  get(path: string): Promise<ApiResult> {
    return this.http.get(path);
  }
}
