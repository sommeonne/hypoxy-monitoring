import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  DEMO_ACCOUNTS,
  DEMO_USERS,
  isDemoMode,
  type AccessTokenPayload,
  type AuthConfigDto,
  type DemoLoginInput,
  type TokenResponse,
} from '@hypoxy/contracts';
import { UsersService } from '../users/users.service';
import type { User } from '../users/user.entity';
import { ExpiringStore } from './expiring-store';
import { isGoogleConfigured } from './google.strategy';
import { registrationMode } from './registration-mode';

const CODE_TTL_MS = 60_000;
const MAX_PENDING_CODES = 1000;

@Injectable()
export class AuthService {
  /**
   * One-time codes for the Google callback. The callback URL carries only the code, so the
   * JWT never shows up in browser history or server logs. In memory, because this service
   * runs as one instance.
   */
  private readonly pendingCodes = new ExpiringStore<TokenResponse>(CODE_TTL_MS, MAX_PENDING_CODES);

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
      registration: registrationMode(this.config),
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
    const code = this.pendingCodes.add(this.signToken(user), now);
    if (code === null) {
      throw new UnauthorizedException('Too many pending sign-ins. Try again in a minute.');
    }
    return code;
  }

  exchangeCode(code: string, now = Date.now()): TokenResponse {
    const token = this.pendingCodes.take(code, now);
    if (!token) throw new UnauthorizedException('The sign-in link has expired. Sign in again.');
    return token;
  }

  async demoLogin({ role, email }: DemoLoginInput): Promise<TokenResponse> {
    if (!this.isDemoEnabled()) throw new NotFoundException('Demo sign-in is turned off');
    const user = role
      ? await this.users.findOne(DEMO_USERS[role].id)
      : await this.users.findByEmail(email ?? '');
    if (!user) throw new NotFoundException('User not found');
    return this.signToken(user);
  }

  private isDemoEnabled(): boolean {
    return isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') });
  }
}
