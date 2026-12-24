import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { HrOrganizationService } from './hr-organization.service.js';
import { DepartmentService } from './department.service.js';
import { EmployeeService } from './employee.service.js';
import type { CreateDepartmentDto, DepartmentListQueryDto } from './department.dto.js';

const departmentId = '10000000-0000-4000-8000-000000000001';
const employeeId = '20000000-0000-4000-8000-000000000002';

function createPrisma() {
  const prisma = {
    organization: {
      findMany: vi.fn().mockResolvedValue([{ id: 'org-1' }]),
      findUnique: vi.fn(),
    },
    department: {
      findFirst: vi.fn().mockResolvedValue({ id: departmentId, isActive: true }),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(1),
      create: vi.fn().mockResolvedValue({ id: departmentId }),
      update: vi.fn().mockResolvedValue({ id: departmentId }),
    },
    employee: {
      findFirst: vi.fn().mockResolvedValue({ id: employeeId }),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      groupBy: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((callback: (transaction: typeof prisma) => Promise<unknown>) => callback(prisma));
  return prisma;
}

function serviceFor(prisma: ReturnType<typeof createPrisma>) {
  const organization = new HrOrganizationService(prisma as never);
  const employees = new EmployeeService(prisma as never, organization);
  return new DepartmentService(prisma as never, organization, employees);
}

function departmentInput(overrides: Partial<CreateDepartmentDto> = {}): CreateDepartmentDto {
  return {
    code: ' cardio ',
    name: ' Cardiology ',
    description: ' Heart care ',
    status: 'ACTIVE',
    ...overrides,
  };
}

describe('DepartmentService', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('creates a normalized department in the internally resolved organization', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();

    await serviceFor(prisma).create(departmentInput());

    expect(prisma.department.create).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        organizationId: 'org-1',
        code: 'CARDIO',
        name: 'Cardiology',
        description: 'Heart care',
        isActive: true,
      },
      select: expect.any(Object),
    }));
  });

  it('maps duplicate department code or name to a conflict response', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.department.create.mockRejectedValue({ code: 'P2002' });

    await expect(serviceFor(prisma).create(departmentInput())).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an initial head assignment before the department has employees', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');

    await expect(serviceFor(createPrisma()).create(departmentInput({ headEmployeeId: employeeId })))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns tenant-scoped departments with employee counts and server pagination', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.department.findMany.mockResolvedValue([{
      id: departmentId,
      code: 'CARDIO',
      name: 'Cardiology',
    }]);
    prisma.employee.groupBy.mockResolvedValue([
      { departmentId, employmentStatus: 'ACTIVE', _count: { _all: 3 } },
      { departmentId, employmentStatus: 'INACTIVE', _count: { _all: 1 } },
    ]);
    const query = Object.assign(new (class implements DepartmentListQueryDto {})(), {
      page: 2, pageSize: 5, search: 'card', status: 'ACTIVE', sortBy: 'name', sortOrder: 'asc',
    });

    const result = await serviceFor(prisma).list(query);

    expect(result.pagination).toEqual({ page: 2, pageSize: 5, total: 1, totalPages: 1 });
    expect(result.data[0]).toMatchObject({ totalEmployees: 4, activeEmployees: 3 });
    expect(prisma.department.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        organizationId: 'org-1',
        OR: expect.arrayContaining([
          { name: { contains: 'card', mode: 'insensitive' } },
          { code: { contains: 'card', mode: 'insensitive' } },
        ]),
        isActive: true,
      },
      skip: 5,
      take: 5,
    }));
  });

  it('returns not found when a department is outside the selected organization', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.department.findFirst.mockResolvedValue(null);

    await expect(serviceFor(prisma).get(departmentId)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.department.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: departmentId, organizationId: 'org-1' },
    }));
  });

  it('requires an active employee assigned to the department as its head', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.employee.findFirst.mockResolvedValue(null);

    await expect(serviceFor(prisma).update(departmentId, { headEmployeeId: employeeId }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.employee.findFirst).toHaveBeenCalledWith({
      where: {
        id: employeeId,
        organizationId: 'org-1',
        departmentId,
        employmentStatus: 'ACTIVE',
      },
      select: { id: true },
    });
    expect(prisma.department.update).not.toHaveBeenCalled();
  });

  it('blocks deactivation while active employees are assigned', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.employee.count.mockResolvedValue(2);

    await expect(serviceFor(prisma).updateStatus(departmentId, 'INACTIVE'))
      .rejects.toBeInstanceOf(ConflictException);
    expect(prisma.employee.count).toHaveBeenCalledWith({
      where: { organizationId: 'org-1', departmentId, employmentStatus: 'ACTIVE' },
    });
    expect(prisma.department.update).not.toHaveBeenCalled();
  });

  it('allows department reactivation and clears a department head on deactivation', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    const service = serviceFor(prisma);

    await service.updateStatus(departmentId, 'ACTIVE');
    expect(prisma.department.update).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: departmentId, organizationId: 'org-1' },
      data: { isActive: true },
    }));

    await service.updateStatus(departmentId, 'INACTIVE');
    expect(prisma.department.update).toHaveBeenLastCalledWith(expect.objectContaining({
      data: { isActive: false, headEmployee: { disconnect: true } },
    }));
  });

  it('provides database-backed department overview distributions', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.employee.groupBy
      .mockResolvedValueOnce([
        { employmentStatus: 'ACTIVE', _count: { _all: 2 } },
        { employmentStatus: 'ON_LEAVE', _count: { _all: 1 } },
      ])
      .mockResolvedValueOnce([{ employmentType: 'FULL_TIME', _count: { _all: 3 } }]);

    const result = await serviceFor(prisma).overview(departmentId);

    expect(result.statistics).toMatchObject({
      totalEmployees: 3,
      activeEmployees: 2,
      inactiveEmployees: 0,
      employeesOnLeave: 1,
    });
    expect(result.employmentTypeDistribution).toEqual([{ employmentType: 'FULL_TIME', count: 3 }]);
  });
});
