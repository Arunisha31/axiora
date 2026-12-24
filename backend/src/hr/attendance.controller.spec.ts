import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PERMISSIONS_KEY } from '../auth/permissions.decorator.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { AttendanceController } from './attendance.controller.js';

const overviewHandler = Object.getOwnPropertyDescriptor(AttendanceController.prototype, 'overview')?.value;
const bulkHandler = Object.getOwnPropertyDescriptor(AttendanceController.prototype, 'bulk')?.value;
const listHandler = Object.getOwnPropertyDescriptor(AttendanceController.prototype, 'list')?.value;
const getHandler = Object.getOwnPropertyDescriptor(AttendanceController.prototype, 'get')?.value;

describe('AttendanceController authorization and route order', () => {
  it('requires JWT and attendance.manage without organization guards', () => {
    const guards = Reflect.getMetadata('__guards__', AttendanceController) as unknown[];
    expect(guards).toContain(JwtAuthGuard);
    expect(guards).toContain(PermissionsGuard);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, AttendanceController)).toEqual(['attendance.manage']);
  });

  it('allows HR and rejects roles without attendance.manage', () => {
    const reflector = { getAllAndOverride: vi.fn().mockReturnValue(['attendance.manage']) };
    const guard = new PermissionsGuard(reflector as never);
    const context = (roles: string[]) => ({
      getHandler: () => overviewHandler,
      getClass: () => AttendanceController,
      switchToHttp: () => ({ getRequest: () => ({ user: { roles } }) }),
    }) as never;

    expect(guard.canActivate(context(['HR']))).toBe(true);
    expect(() => guard.canActivate(context(['DOCTOR']))).toThrow(ForbiddenException);
  });

  it('registers overview and bulk static routes independently of parameter routes', () => {
    expect(Reflect.getMetadata('path', overviewHandler)).toBe('attendance/overview');
    expect(Reflect.getMetadata('path', bulkHandler)).toBe('attendance/bulk');
    expect(Reflect.getMetadata('path', listHandler)).toBe('attendance');
    expect(Reflect.getMetadata('path', getHandler)).toBe('attendance/:id');
  });
});
