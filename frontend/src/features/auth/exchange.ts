import type { TokenResponse } from '@hypoxy/contracts';
import { authApi } from '@/api/auth';

/**
 * A one-time code can be exchanged once. React StrictMode runs effects twice in
 * development, so the exchange for a code is shared instead of sent twice.
 */
const exchanges = new Map<string, Promise<TokenResponse>>();

export function exchangeOnce(code: string): Promise<TokenResponse> {
  let pending = exchanges.get(code);
  if (!pending) {
    pending = authApi.exchangeCode({ code });
    exchanges.set(code, pending);
  }
  return pending;
}
