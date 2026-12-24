import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from './permissions.decorator.js';
import type { Permission } from './rbac.js';
import { permissionsForRoles } from './rbac.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required?.length) return true;
    const request = context.switchToHttp().getRequest();
    const roles = (request.user?.roles ?? []) as string[];
    const granted = permissionsForRoles(roles);
    if (required.every((permission) => granted.includes(permission))) return true;
    throw new ForbiddenException('Insufficient permissions');
  }
}
