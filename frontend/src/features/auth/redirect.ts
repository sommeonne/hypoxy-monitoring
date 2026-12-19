const RETURN_TO_KEY = 'hypoxy.returnTo';

/** Only same-app paths, so a crafted link cannot send the user to another site. */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  if (value.startsWith('/login') || value.startsWith('/auth/')) return null;
  return value;
}

export function rememberReturnPath(path: string | null): void {
  const safe = safeReturnPath(path);
  if (safe) sessionStorage.setItem(RETURN_TO_KEY, safe);
  else sessionStorage.removeItem(RETURN_TO_KEY);
}

export function takeReturnPath(): string | null {
  const value = sessionStorage.getItem(RETURN_TO_KEY);
  sessionStorage.removeItem(RETURN_TO_KEY);
  return safeReturnPath(value);
}
