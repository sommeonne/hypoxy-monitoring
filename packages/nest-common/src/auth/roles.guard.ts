import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Role } from '@hypoxy/contracts';
import { readAuthUser, type AuthUser } from './auth-user';
import { PUBLIC_KEY, ROLES_KEY } from './roles.decorator';
import { INTERNAL_TOKEN_HEADER, isInternalTokenValid } from './internal-token';

export type RequestWithUser = Request & { authUser?: AuthUser };

/**
 * Denies by default: a route must say who can call it with `@Roles(...)`, or open itself
 * with `@Public()`. The guard runs globally in every service.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean | undefined>(PUBLIC_KEY, targets)) return true;

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    if (!isInternalTokenValid(request.headers[INTERNAL_TOKEN_HEADER])) {
      throw new UnauthorizedException('Unknown caller: requests must come through the gateway');
    }
    const user = readAuthUser(request.headers);
    if (!user) throw new UnauthorizedException('Missing or invalid identity');
    request.authUser = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (!roles || roles.length === 0) {
      throw new ForbiddenException('This route has no access rule');
    }
    if (!roles.includes(user.role)) {
      throw new ForbiddenException('Your role cannot use this route');
    }
    return true;
  }
}
