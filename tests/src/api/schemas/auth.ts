import {
  RegistrationMode,
  USER_ROLES,
  type AccessTokenPayload,
  type AuthConfigDto,
  type TokenResponse,
} from '@hypoxy/contracts';
import { z } from 'zod';
import { contract } from './contract';

const userRole = z.enum(USER_ROLES);

export const tokenSchema = contract<TokenResponse>()(z.strictObject({ accessToken: z.jwt() }));

export const authConfigSchema = contract<AuthConfigDto>()(
  z.strictObject({
    googleEnabled: z.boolean(),
    demoEnabled: z.boolean(),
    demoAccounts: z.array(
      z.strictObject({ role: userRole, name: z.string(), description: z.string() }),
    ),
    registration: z.enum(RegistrationMode),
  }),
);

/** The claims inside an access token. */
export const accessTokenPayloadSchema = contract<AccessTokenPayload>()(
  z.strictObject({
    sub: z.uuid(),
    role: userRole,
    email: z.email(),
    firstName: z.string(),
    lastName: z.string(),
    patientId: z.uuid().optional(),
    iat: z.number().int().optional(),
    exp: z.number().int().optional(),
  }),
);
