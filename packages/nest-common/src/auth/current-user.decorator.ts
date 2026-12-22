import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { readAuthUser, type AuthUser } from './auth-user';
import type { RequestWithUser } from './roles.guard';

/** Injects the caller that `RolesGuard` identified. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.authUser ?? readAuthUser(request.headers);
    if (!user) throw new UnauthorizedException('Missing or invalid identity');
    return user;
  },
);
