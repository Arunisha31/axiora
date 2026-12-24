import { afterEach, describe, expect, it, vi } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { HrService } from './hr.service.js';

function createPrisma(organizations = [{ id: 'org-1' }]) {
  return {
    organization: {
      findMany: vi.fn().mockResolvedValue(organizations),
      findUnique: vi.fn().mockResolvedValue({ id: 'org-2' }),
    },
    employee: {
      count: vi.fn().mockResolvedValue(20),
      groupBy: vi.fn().mockResolvedValue([]),
      findMany: vi.fn().mockResolvedValue([]),
    },
    department: {
      count: vi.fn().mockResolvedValue(11),
      findMany: vi.fn().mockResolvedValue([]),
    },
  };
}

describe('HrService', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('uses the only organization and returns organization-scoped database statistics', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();

    const result = await new HrService(prisma as never).overview();

    expect(result.statistics.totalEmployees).toBe(20);
    expect(result.statistics.activeDepartments).toBe(11);
    expect(prisma.organization.findMany).toHaveBeenCalledWith({ select: { id: true }, take: 2 });
    expect(prisma.employee.count).toHaveBeenCalledWith({ where: { organizationId: 'org-1' } });
  });

  it('fails closed when multiple organizations exist without explicit configuration', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma([{ id: 'org-1' }, { id: 'org-2' }]);

    await expect(new HrService(prisma as never).overview()).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(prisma.employee.count).not.toHaveBeenCalled();
  });

  it('uses a configured organization when multiple organizations exist', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-2');
    const prisma = createPrisma([{ id: 'org-1' }, { id: 'org-2' }]);

    const result = await new HrService(prisma as never).overview();

    expect(result.statistics.totalEmployees).toBe(20);
    expect(prisma.organization.findUnique).toHaveBeenCalledWith({
      where: { id: 'org-2' },
      select: { id: true },
    });
    expect(prisma.employee.count).toHaveBeenCalledWith({ where: { organizationId: 'org-2' } });
    expect(prisma.organization.findMany).not.toHaveBeenCalled();
  });
});
