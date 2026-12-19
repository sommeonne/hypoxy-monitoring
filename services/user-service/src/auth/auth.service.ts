import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import {
  DEMO_ACCOUNTS,
  DEMO_USERS,
  UserRole,
  isDemoMode,
  type AccessTokenPayload,
  type AuthConfigDto,
  type TokenResponse,
} from '@hypoxy/contracts';
import { UsersService } from '../users/users.service';
import type { User } from '../users/user.entity';
import { isGoogleConfigured } from './google.strategy';

const CODE_TTL_MS = 60_000;
const MAX_PENDING_CODES = 1000;

interface PendingCode {
  token: TokenResponse;
  expiresAt: number;
}

@Injectable()
export class AuthService {
  /**
   * One-time codes for the Google callback. The callback URL carries only the code, so the
   * JWT never shows up in browser history or server logs. In memory, because this service
   * runs as one instance.
   */
  private readonly pendingCodes = new Map<string, PendingCode>();

  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly config: ConfigService,
  ) {}

  getConfig(): AuthConfigDto {
    const demoEnabled = this.isDemoEnabled();
    return {
      googleEnabled: isGoogleConfigured(this.config),
      demoEnabled,
      demoAccounts: demoEnabled ? [...DEMO_ACCOUNTS] : [],
    };
  }

  signToken(user: User): TokenResponse {
    const payload: AccessTokenPayload = {
      sub: user.id,
      role: user.role,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      ...(user.patientId ? { patientId: user.patientId } : {}),
    };
    return { accessToken: this.jwt.sign(payload) };
  }

  createCode(user: User, now = Date.now()): string {
    this.dropExpiredCodes(now);
    if (this.pendingCodes.size >= MAX_PENDING_CODES) {
      throw new UnauthorizedException('Too many pending sign-ins. Try again in a minute.');
    }
    const code = randomBytes(32).toString('hex');
    this.pendingCodes.set(code, { token: this.signToken(user), expiresAt: now + CODE_TTL_MS });
    return code;
  }

  exchangeCode(code: string, now = Date.now()): TokenResponse {
    const entry = this.pendingCodes.get(code);
    this.pendingCodes.delete(code);
    if (!entry || entry.expiresAt < now) {
      throw new UnauthorizedException('The sign-in link has expired. Sign in again.');
    }
    return entry.token;
  }

  async demoLogin(role: UserRole): Promise<TokenResponse> {
    if (!this.isDemoEnabled()) throw new NotFoundException('Demo sign-in is turned off');
    const id = DEMO_USERS[role].id;
    return this.signToken(await this.users.findOne(id));
  }

  private isDemoEnabled(): boolean {
    return isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') });
  }

  private dropExpiredCodes(now: number): void {
    for (const [code, entry] of this.pendingCodes) {
      if (entry.expiresAt < now) this.pendingCodes.delete(code);
    }
  }
}
