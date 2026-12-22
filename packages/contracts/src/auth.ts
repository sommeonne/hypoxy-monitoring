import type { RegistrationMode } from './registration';
import type { UserRole } from './roles';

export interface TokenResponse {
  accessToken: string;
}

export interface ExchangeCodeInput {
  code: string;
}

export interface DemoAccount {
  role: UserRole;
  name: string;
  description: string;
}

/** Tells the sign-in page which sign-in methods the server has turned on. */
export interface AuthConfigDto {
  googleEnabled: boolean;
  demoEnabled: boolean;
  demoAccounts: DemoAccount[];
  registration: RegistrationMode;
}

/** Either the demo account of a role, or any existing account by its email. */
export interface DemoLoginInput {
  role?: UserRole;
  email?: string;
}
