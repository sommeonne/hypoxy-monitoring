import type { Role } from '@hypoxy/contracts';
import type { ApiResult, Http } from '@api/http';

/** The public sign-in routes (`/api/auth`). They need no token. */
export class AuthClient {
  constructor(private readonly http: Http) {}

  /** GET /auth/config: which sign-in methods the server offers. */
  config(): Promise<ApiResult> {
    return this.http.get('/auth/config');
  }

  /**
   * POST /auth/demo: signs in as the seeded demo account of a role.
   * `role` is typed as `Role`, which includes `service`, so a test can ask for a role that
   * must be refused.
   */
  demoLogin(role: Role): Promise<ApiResult> {
    return this.http.post('/auth/demo', { role });
  }

  /** POST /auth/demo with an email: signs in as any account, in demo mode only. */
  demoLoginByEmail(email: string): Promise<ApiResult> {
    return this.http.post('/auth/demo', { email });
  }

  /** POST /auth/exchange: swaps the one-time code of a Google sign-in for a token. */
  exchange(code: string): Promise<ApiResult> {
    return this.http.post('/auth/exchange', { code });
  }
}
