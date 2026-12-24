import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { HrOrganizationService } from './hr-organization.service.js';
import { EmployeeService } from './employee.service.js';
import { EmployeeListQueryDto, type CreateEmployeeDto } from './employee.dto.js';

const departmentId = '10000000-0000-4000-8000-000000000001';

function createPrisma() {
  const prisma = {
    organization: {
      findMany: vi.fn().mockResolvedValue([{ id: 'org-1' }]),
      findUnique: vi.fn(),
    },
    department: {
      findFirst: vi.fn().mockResolvedValue({ id: departmentId }),
      findMany: vi.fn().mockResolvedValue([]),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    employee: {
      create: vi.fn().mockResolvedValue({ id: 'employee-1' }),
      findFirst: vi.fn().mockResolvedValue({
        dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
        joiningDate: new Date('2020-01-01T00:00:00.000Z'),
        departmentId,
      }),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(26),
      update: vi.fn().mockResolvedValue({ id: 'employee-1' }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((callback: (transaction: typeof prisma) => Promise<unknown>) => callback(prisma));
  return prisma;
}

function serviceFor(prisma: ReturnType<typeof createPrisma>) {
  return new EmployeeService(prisma as never, new HrOrganizationService(prisma as never));
}

function employeeInput(overrides: Partial<CreateEmployeeDto> = {}): CreateEmployeeDto {
  return {
    firstName: ' Ada ',
    lastName: ' Lovelace ',
    email: ' ADA@EXAMPLE.COM ',
    phone: '+1 555 0100',
    dateOfBirth: '1990-01-01',
    gender: 'Female',
    address: '1 Example Street',
    employeeCode: ' ax-2001 ',
    departmentId,
    designation: 'Analyst',
    employmentType: 'FULL_TIME',
    joiningDate: '2020-01-01',
    employmentStatus: 'ACTIVE',
    ...overrides,
  };
}

describe('EmployeeService', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('creates a normalized employee in the internally selected organization without creating an account', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();

    await serviceFor(prisma).create(employeeInput());

    expect(prisma.employee.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        employeeCode: 'AX-2001',
        organizationId: 'org-1',
        firstName: 'Ada',
        email: 'ada@example.com',
        employeeRole: 'EMPLOYEE',
      }),
      select: expect.any(Object),
    }));
    expect(prisma.employee.create.mock.calls[0][0]).not.toHaveProperty('data.userId');
    expect(prisma.department.findFirst).toHaveBeenCalledWith({
      where: { id: departmentId, organizationId: 'org-1', isActive: true },
      select: { id: true },
    });
  });

  it('reports duplicate employee codes as conflicts', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.employee.create.mockRejectedValue({ code: 'P2002' });

    await expect(serviceFor(prisma).create(employeeInput())).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects departments outside the organization or inactive departments', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.department.findFirst.mockResolvedValue(null);

    await expect(serviceFor(prisma).create(employeeInput())).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.employee.create).not.toHaveBeenCalled();
  });

  it('rejects a future date of birth before writing', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();

    await expect(serviceFor(prisma).create(employeeInput({ dateOfBirth: '2099-01-01' })))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.employee.create).not.toHaveBeenCalled();
  });

  it('retrieves records within the internally selected organization only', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.employee.findFirst.mockResolvedValue(null);

    await expect(serviceFor(prisma).get('employee-from-another-org')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.employee.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'employee-from-another-org',
        organizationId: 'org-1',
        department: { is: { organizationId: 'org-1' } },
      },
    }));
  });

  it('returns a matching employee profile from the selected organization', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.employee.findFirst.mockResolvedValue({ id: 'employee-1', employeeCode: 'AX-1' });

    await expect(serviceFor(prisma).get('employee-1')).resolves.toMatchObject({
      id: 'employee-1',
      employeeCode: 'AX-1',
    });
    expect(prisma.employee.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'employee-1',
        organizationId: 'org-1',
        department: { is: { organizationId: 'org-1' } },
      },
    }));
  });

  it('updates employee fields without allowing the organization scope to change', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();

    await serviceFor(prisma).update('employee-1', { designation: 'Senior Analyst' });

    expect(prisma.employee.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'employee-1', organizationId: 'org-1' },
      data: { designation: 'Senior Analyst' },
    }));
  });

  it('supports deactivation and reactivation as status updates', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    const service = serviceFor(prisma);

    await service.updateStatus('employee-1', { employmentStatus: 'INACTIVE' });
    await service.updateStatus('employee-1', { employmentStatus: 'ACTIVE' });

    expect(prisma.employee.update).toHaveBeenNthCalledWith(1, expect.objectContaining({
      where: { id: 'employee-1', organizationId: 'org-1' },
      data: { employmentStatus: 'INACTIVE' },
    }));
    expect(prisma.employee.update).toHaveBeenNthCalledWith(2, expect.objectContaining({
      data: { employmentStatus: 'ACTIVE' },
    }));
    expect(prisma.department.updateMany).toHaveBeenCalledWith({
      where: { organizationId: 'org-1', headEmployeeId: 'employee-1' },
      data: { headEmployeeId: null },
    });
  });

  it('rejects employee reactivation in an inactive department', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    prisma.employee.findFirst.mockResolvedValue({
      id: 'employee-1',
      departmentId,
      dateOfBirth: null,
      joiningDate: new Date('2020-01-01T00:00:00.000Z'),
      employmentStatus: 'INACTIVE',
    });
    prisma.department.findFirst.mockResolvedValue(null);

    await expect(serviceFor(prisma).updateStatus('employee-1', { employmentStatus: 'ACTIVE' }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.employee.update).not.toHaveBeenCalled();
  });

  it('searches, filters, sorts and paginates on the server', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', '');
    const prisma = createPrisma();
    const query = Object.assign(new EmployeeListQueryDto(), {
      page: 2,
      pageSize: 5,
      search: 'Ada',
      departmentId,
      status: 'ACTIVE',
      employmentType: 'FULL_TIME',
      sortBy: 'lastName',
      sortOrder: 'asc',
    });

    const result = await serviceFor(prisma).list(query);

    expect(result.pagination).toEqual({ page: 2, pageSize: 5, total: 26, totalPages: 6 });
    expect(prisma.employee.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        organizationId: 'org-1',
        departmentId,
        employmentStatus: 'ACTIVE',
        employmentType: 'FULL_TIME',
        OR: expect.arrayContaining([
          { email: { contains: 'Ada', mode: 'insensitive' } },
          { firstName: { contains: 'Ada', mode: 'insensitive' } },
        ]),
      }),
      orderBy: [{ lastName: 'asc' }, { id: 'asc' }],
      skip: 5,
      take: 5,
    }));
  });
});
