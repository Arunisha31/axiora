import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PERMISSIONS_KEY } from '../auth/permissions.decorator.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { OrganizationGuard } from '../organizations/organization.guard.js';
import { HrController } from './hr.controller.js';

const overviewHandler = Object.getOwnPropertyDescriptor(HrController.prototype, 'overview')?.value;

describe('HrController authorization', () => {
  it('requires a valid JWT and employees.manage permission without an organization guard', () => {
    expect(overviewHandler).toBeTypeOf('function');
    const guards = Reflect.getMetadata('__guards__', overviewHandler) as unknown[];

    expect(guards).toContain(JwtAuthGuard);
    expect(guards).toContain(PermissionsGuard);
    expect(guards).not.toContain(OrganizationGuard);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, overviewHandler)).toEqual(['employees.manage']);
  });

  it('allows HR and rejects roles without employees.manage', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['employees.manage']) };
    const guard = new PermissionsGuard(reflector as never);
    const createContext = (roles: string[]) => ({
      getHandler: () => overviewHandler,
      getClass: () => HrController,
      switchToHttp: () => ({ getRequest: () => ({ user: { roles } }) }),
    }) as never;

    expect(guard.canActivate(createContext(['HR']))).toBe(true);
    expect(() => guard.canActivate(createContext(['DOCTOR']))).toThrow(ForbiddenException);
  });
});
