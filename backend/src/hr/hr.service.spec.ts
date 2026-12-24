import { describe, expect, it, vi } from 'vitest';
import { HrService } from './hr.service';

describe('HrService', () => {
  it('returns zero-safe database-backed overview', async () => {
    const prisma = {
      employee: {
        count: vi.fn().mockResolvedValue(0),
        groupBy: vi.fn().mockResolvedValue([]),
        findMany: vi.fn().mockResolvedValue([]),
      },
      department: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    };
    const result = await new HrService(prisma as never).overview('org-1');
    expect(result.statistics.totalEmployees).toBe(0);
    expect(result.departmentDistribution).toEqual([]);
    expect(result.employmentTypeDistribution).toEqual([]);
  });
});
