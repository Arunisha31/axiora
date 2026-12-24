import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { EmployeeService } from './employee.service.js';
import { EmployeeListQueryDto } from './employee.dto.js';
import { HrOrganizationService } from './hr-organization.service.js';
import {
  CreateDepartmentDto,
  DepartmentListQueryDto,
  UpdateDepartmentDto,
} from './department.dto.js';

const departmentSelect = {
  id: true,
  organizationId: true,
  code: true,
  name: true,
  description: true,
  isActive: true,
  headEmployeeId: true,
  createdAt: true,
  updatedAt: true,
  headEmployee: {
    select: { id: true, employeeCode: true, firstName: true, lastName: true },
  },
} satisfies Prisma.DepartmentSelect;

function isPrismaError(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

function isConflict(error: unknown): boolean {
  return isPrismaError(error, 'P2002');
}

function departmentOrderBy(
  field: NonNullable<DepartmentListQueryDto['sortBy']>,
  order: 'asc' | 'desc',
): Prisma.DepartmentOrderByWithRelationInput {
  switch (field) {
    case 'code': return { code: order };
    case 'createdAt': return { createdAt: order };
    case 'status': return { isActive: order };
    case 'name': return { name: order };
  }
}

@Injectable()
export class DepartmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organization: HrOrganizationService,
    private readonly employees: EmployeeService,
  ) {}

  async list(query: DepartmentListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const search = query.search?.trim();
    const where: Prisma.DepartmentWhereInput = {
      organizationId,
      ...(search ? {
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
      ...(query.status ? { isActive: query.status === 'ACTIVE' } : {}),
    };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const order = query.sortOrder ?? 'asc';
    const sort = query.sortBy ?? 'name';
    const [rows, total] = await Promise.all([
      this.prisma.department.findMany({
        where,
        select: departmentSelect,
        orderBy: [departmentOrderBy(sort, order), { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.department.count({ where }),
    ]);
    const departmentIds = rows.map((row) => row.id);
    const statusCounts = departmentIds.length
      ? await this.prisma.employee.groupBy({
        by: ['departmentId', 'employmentStatus'],
        where: { organizationId, departmentId: { in: departmentIds } },
        _count: { _all: true },
      })
      : [];
    const employeeCountsByDepartment = new Map<string, { total: number; active: number }>();
    for (const row of statusCounts) {
      const counts = employeeCountsByDepartment.get(row.departmentId) ?? { total: 0, active: 0 };
      counts.total += row._count._all;
      if (row.employmentStatus === 'ACTIVE') counts.active = row._count._all;
      employeeCountsByDepartment.set(row.departmentId, counts);
    }

    return {
      data: rows.map((department) => ({
        ...department,
        totalEmployees: employeeCountsByDepartment.get(department.id)?.total ?? 0,
        activeEmployees: employeeCountsByDepartment.get(department.id)?.active ?? 0,
      })),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async get(id: string) {
    const organizationId = await this.organization.getOrganizationId();
    const department = await this.prisma.department.findFirst({
      where: { id, organizationId },
      select: departmentSelect,
    });
    if (!department) throw new NotFoundException('Department not found.');
    return department;
  }

  async overview(id: string) {
    const organizationId = await this.organization.getOrganizationId();
    const department = await this.prisma.department.findFirst({
      where: { id, organizationId },
      select: departmentSelect,
    });
    if (!department) throw new NotFoundException('Department not found.');

    const where = { organizationId, departmentId: id };
    const [statusRows, typeRows] = await Promise.all([
      this.prisma.employee.groupBy({
        by: ['employmentStatus'],
        where,
        _count: { _all: true },
      }),
      this.prisma.employee.groupBy({
        by: ['employmentType'],
        where,
        _count: { _all: true },
      }),
    ]);
    const counts = new Map(statusRows.map((row) => [row.employmentStatus, row._count._all]));
    return {
      department,
      statistics: {
        totalEmployees: statusRows.reduce((sum, row) => sum + row._count._all, 0),
        activeEmployees: counts.get('ACTIVE') ?? 0,
        inactiveEmployees: counts.get('INACTIVE') ?? 0,
        employeesOnLeave: counts.get('ON_LEAVE') ?? 0,
        terminatedEmployees: counts.get('TERMINATED') ?? 0,
      },
      employmentTypeDistribution: typeRows.map((row) => ({
        employmentType: row.employmentType,
        count: row._count._all,
      })),
    };
  }

  async employeesInDepartment(id: string, query: EmployeeListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const department = await this.prisma.department.findFirst({
      where: { id, organizationId },
      select: { id: true },
    });
    if (!department) throw new NotFoundException('Department not found.');
    return this.employees.list(Object.assign(new EmployeeListQueryDto(), query, { departmentId: id }));
  }

  async create(input: CreateDepartmentDto) {
    if (input.headEmployeeId) {
      throw new BadRequestException('Create the department first, then assign a head who belongs to it.');
    }
    const organizationId = await this.organization.getOrganizationId();
    try {
      return await this.prisma.department.create({
        data: {
          organizationId,
          code: input.code.trim().toUpperCase(),
          name: input.name.trim(),
          description: input.description?.trim() || null,
          isActive: input.status !== 'INACTIVE',
        },
        select: departmentSelect,
      });
    } catch (error) {
      if (isConflict(error)) {
        throw new ConflictException('A department with this code or name already exists.');
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateDepartmentDto) {
    if (
      input.code === undefined &&
      input.name === undefined &&
      input.description === undefined &&
      input.headEmployeeId === undefined &&
      input.status === undefined
    ) {
      throw new BadRequestException('At least one department field must be provided.');
    }
    const organizationId = await this.organization.getOrganizationId();
    const data: Prisma.DepartmentUpdateInput = {};
    if (input.code !== undefined) data.code = input.code.trim().toUpperCase();
    if (input.name !== undefined) data.name = input.name.trim();
    if (input.description !== undefined) data.description = input.description?.trim() || null;
    if (input.headEmployeeId !== undefined) {
      data.headEmployee = input.headEmployeeId ? { connect: { id: input.headEmployeeId } } : { disconnect: true };
    }
    if (input.status !== undefined) data.isActive = input.status === 'ACTIVE';

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.department.findFirst({
          where: { id, organizationId },
          select: { id: true, isActive: true },
        });
        if (!existing) throw new NotFoundException('Department not found.');

        if (input.headEmployeeId) {
          const departmentWillBeActive = input.status === undefined ? existing.isActive : input.status === 'ACTIVE';
          if (!departmentWillBeActive) {
            throw new BadRequestException('An inactive department cannot have a department head.');
          }
          const head = await tx.employee.findFirst({
            where: {
              id: input.headEmployeeId,
              organizationId,
              departmentId: id,
              employmentStatus: 'ACTIVE',
            },
            select: { id: true },
          });
          if (!head) {
            throw new BadRequestException('Department head must be an active employee assigned to this department.');
          }
        }

        if (input.status === 'INACTIVE') {
          const activeEmployees = await tx.employee.count({
            where: { organizationId, departmentId: id, employmentStatus: 'ACTIVE' },
          });
          if (activeEmployees > 0) {
            throw new ConflictException('Transfer or deactivate active employees before deactivating this department.');
          }
          data.headEmployee = { disconnect: true };
        }

        return tx.department.update({ where: { id, organizationId }, data, select: departmentSelect });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (isConflict(error)) {
        throw new ConflictException('A department with this code or name already exists.');
      }
      throw error;
    }
  }

  async updateStatus(id: string, status: 'ACTIVE' | 'INACTIVE') {
    return this.update(id, { status });
  }
}
