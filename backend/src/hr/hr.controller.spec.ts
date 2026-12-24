import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PERMISSIONS_KEY } from '../auth/permissions.decorator.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { OrganizationGuard } from '../organizations/organization.guard.js';
import { DepartmentListQueryDto } from './department.dto.js';
import { HrController } from './hr.controller.js';

const overviewHandler = Object.getOwnPropertyDescriptor(HrController.prototype, 'overview')?.value;

describe('HrController authorization', () => {
  it('requires a valid JWT and employees.manage permission without an organization guard', () => {
    const guards = Reflect.getMetadata('__guards__', HrController) as unknown[];

    expect(guards).toContain(JwtAuthGuard);
    expect(guards).toContain(PermissionsGuard);
    expect(guards).not.toContain(OrganizationGuard);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, HrController)).toEqual(['employees.manage']);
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

  it('preserves the legacy department-options array for existing employee forms', async () => {
    const options = [{ id: 'department-1', name: 'Cardiology', code: 'CARDIO', isActive: true }];
    const employees = { departments: vi.fn().mockResolvedValue(options) };
    const departments = { list: vi.fn() };
    const controller = new HrController({} as never, employees as never, departments as never);

    await expect(controller.departmentsList(new DepartmentListQueryDto())).resolves.toBe(options);
    expect(employees.departments).toHaveBeenCalledOnce();
    expect(departments.list).not.toHaveBeenCalled();
  });

  it('uses the paginated management service when department query parameters are provided', async () => {
    const result = { data: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 } };
    const employees = { departments: vi.fn() };
    const departments = { list: vi.fn().mockResolvedValue(result) };
    const controller = new HrController({} as never, employees as never, departments as never);
    const query = Object.assign(new DepartmentListQueryDto(), { page: 1 });

    await expect(controller.departmentsList(query)).resolves.toBe(result);
    expect(departments.list).toHaveBeenCalledWith(query);
    expect(employees.departments).not.toHaveBeenCalled();
  });
});
