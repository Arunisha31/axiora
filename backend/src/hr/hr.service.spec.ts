import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { EmployeeService } from './employee.service.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { HrService } from './hr.service.js';

function createPrisma(organizations = [{ id: 'org-1' }]) {
  const prisma = {
    organization: {
      findMany: vi.fn().mockResolvedValue(organizations),
      findUnique: vi.fn().mockResolvedValue({ id: 'org-2' }),
    },
    employee: {
      count: vi.fn().mockResolvedValue(20),
      groupBy: vi.fn().mockResolvedValue([]),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue({ id: 'employee-2', departmentId: 'department-1' }),
      update: vi.fn().mockResolvedValue({ id: 'employee-2' }),
    },
    department: {
      count: vi.fn().mockResolvedValue(11),
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue({ id: 'department-1' }),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation(
    (callback: (transaction: typeof prisma) => Promise<unknown>) => callback(prisma),
  );
  return prisma;
}

describe('HrService', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the only organization and returns organization-scoped database statistics', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();

    const organization = new HrOrganizationService(prisma as never);
    const result = await new HrService(prisma as never, organization).overview();

    expect(result.statistics.totalEmployees).toBe(20);
    expect(result.statistics.activeDepartments).toBe(11);
    expect(prisma.organization.findMany).toHaveBeenCalledWith({ select: { id: true }, take: 2 });
    expect(prisma.employee.count).toHaveBeenCalledWith({ where: { organizationId: 'org-1' } });
  });

  it('fails closed when multiple organizations exist without explicit configuration', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma([{ id: 'org-1' }, { id: 'org-2' }]);

    const organization = new HrOrganizationService(prisma as never);
    await expect(new HrService(prisma as never, organization).overview()).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.employee.count).not.toHaveBeenCalled();
  });

  it('uses a configured organization when multiple organizations exist', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-2');
    const prisma = createPrisma([{ id: 'org-1' }, { id: 'org-2' }]);

    const organization = new HrOrganizationService(prisma as never);
    const result = await new HrService(prisma as never, organization).overview();

    expect(result.statistics.totalEmployees).toBe(20);
    expect(prisma.organization.findUnique).toHaveBeenCalledWith({
      where: { id: 'org-2' },
      select: { id: true },
    });
    expect(prisma.employee.count).toHaveBeenCalledWith({ where: { organizationId: 'org-2' } });
    expect(prisma.organization.findMany).not.toHaveBeenCalled();
  });

  it('reflects employee status updates in the next dashboard overview', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    const employeeStatuses = ['ACTIVE', 'ACTIVE'];
    prisma.employee.count.mockImplementation(async ({ where }: { where: { employmentStatus?: string; joiningDate?: unknown } }) => {
      if (where.joiningDate) return 0;
      return where.employmentStatus
        ? employeeStatuses.filter((status) => status === where.employmentStatus).length
        : employeeStatuses.length;
    });
    prisma.employee.update.mockImplementation(async ({ where, data }: { where: { id: string }; data: { employmentStatus: string } }) => {
      employeeStatuses[where.id === 'employee-2' ? 1 : 0] = data.employmentStatus;
      return { id: where.id };
    });
    const organization = new HrOrganizationService(prisma as never);

    await new EmployeeService(prisma as never, organization).updateStatus('employee-2', { employmentStatus: 'INACTIVE' });
    const overview = await new HrService(prisma as never, organization).overview();

    expect(overview.statistics.totalEmployees).toBe(2);
    expect(overview.statistics.activeEmployees).toBe(1);
    expect(overview.statistics.inactiveEmployees).toBe(1);
  });
});
