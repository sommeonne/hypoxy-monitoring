import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole, isUserRole, type AccessTokenPayload } from '@hypoxy/contracts';
import type { AuthUser } from '@hypoxy/nest-common';

export interface VerifiedToken {
  user: AuthUser;
  /** Expiry as a Unix time in seconds, when the token has one. */
  expiresAt: number | null;
}

/** Reads `Bearer <token>`. */
export function bearerToken(header: string | undefined): string | null {
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

/**
 * Verifies an access token and turns it into the caller identity. Only user roles are
 * accepted: the `service` role never comes from a token.
 */
@Injectable()
export class TokenVerifier {
  constructor(private readonly jwt: JwtService) {}

  verify(token: string | null | undefined): VerifiedToken | null {
    if (!token) return null;
    let payload: Partial<AccessTokenPayload>;
    try {
      payload = this.jwt.verify<Partial<AccessTokenPayload>>(token);
    } catch {
      return null;
    }
    const { sub, role, patientId, exp } = payload;
    if (typeof sub !== 'string' || !isUserRole(role)) return null;
    if (role === UserRole.Patient && typeof patientId !== 'string') return null;
    return {
      user: { id: sub, role, patientId: role === UserRole.Patient ? (patientId ?? null) : null },
      expiresAt: typeof exp === 'number' ? exp : null,
    };
  }
}
