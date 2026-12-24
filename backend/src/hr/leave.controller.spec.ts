import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PERMISSIONS_KEY } from '../auth/permissions.decorator.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { LeaveController } from './leave.controller.js';

const overviewHandler = Object.getOwnPropertyDescriptor(LeaveController.prototype, 'overview')?.value;
const calendarHandler = Object.getOwnPropertyDescriptor(LeaveController.prototype, 'calendar')?.value;
const listHandler = Object.getOwnPropertyDescriptor(LeaveController.prototype, 'list')?.value;
const getHandler = Object.getOwnPropertyDescriptor(LeaveController.prototype, 'get')?.value;

describe('LeaveController authorization and routes', () => {
  it('requires JWT and leave.manage without organization guards', () => {
    const guards = Reflect.getMetadata('__guards__', LeaveController) as unknown[];
    expect(guards).toEqual([JwtAuthGuard, PermissionsGuard]);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, LeaveController)).toEqual(['leave.manage']);
  });

  it('allows HR and denies roles without leave.manage', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['leave.manage']) };
    const guard = new PermissionsGuard(reflector as never);
    const context = (roles: string[]) => ({
      getHandler: () => overviewHandler,
      getClass: () => LeaveController,
      switchToHttp: () => ({ getRequest: () => ({ user: { roles } }) }),
    }) as never;

    expect(guard.canActivate(context(['HR']))).toBe(true);
    expect(() => guard.canActivate(context(['DOCTOR']))).toThrow(ForbiddenException);
  });

  it('registers leave overview and calendar before the parameterized request route', () => {
    expect(Reflect.getMetadata('path', overviewHandler)).toBe('leaves/overview');
    expect(Reflect.getMetadata('path', calendarHandler)).toBe('leaves/calendar');
    expect(Reflect.getMetadata('path', listHandler)).toBe('leaves');
    expect(Reflect.getMetadata('path', getHandler)).toBe('leaves/:id');
  });
});
