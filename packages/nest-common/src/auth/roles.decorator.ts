import { SetMetadata } from '@nestjs/common';
import type { Role } from '@hypoxy/contracts';

export const ROLES_KEY = 'hypoxy:roles';
export const PUBLIC_KEY = 'hypoxy:public';

/** Allows only callers with one of `roles`. */
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);

/** Opens a route to callers without identity headers, such as health checks. */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(PUBLIC_KEY, true);
