import type {
  AuthConfigDto,
  DemoLoginInput,
  ExchangeCodeInput,
  TokenResponse,
} from '@hypoxy/contracts';
import { API_BASE_URL, api } from '@/lib/api-client';

export const authApi = {
  config: () => api.get<AuthConfigDto>('/auth/config'),
  exchangeCode: (input: ExchangeCodeInput) =>
    api.post<TokenResponse>('/auth/exchange', input, { anonymous: true }),
  demoLogin: (input: DemoLoginInput) =>
    api.post<TokenResponse>('/auth/demo', input, { anonymous: true }),
  /** Full-page navigation: Google sends the browser back to `/auth/callback?code=…`. */
  googleSignInUrl: `${API_BASE_URL}/auth/google`,
};
