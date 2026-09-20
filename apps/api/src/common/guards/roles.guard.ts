import { CanActivate, type ExecutionContext, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '@tedi/shared';
import { ROLES_KEY } from '../decorators/roles.decorator';
import type { AuthenticatedUser } from '../interfaces/jwt-payload.interface';

// Guard to check the stored role
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  // Check if the @Roles decorator is present in an endpoint
  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // Check if it exists any @Roles or if it is empty
    if (!required || required.length === 0) return true;

    // Get the request and the user from JwtStrategy
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;

    // We check if the user role is within the @Roles permissions
    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException('Insufficient privileges for this operation');
    }
    return true;
  }
}