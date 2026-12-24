import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { HrOrganizationService } from './hr-organization.service.js';
import {
  CreateEmployeeDto,
  EmployeeListQueryDto,
  EmployeeSortField,
  UpdateEmployeeDto,
  UpdateEmployeeStatusDto,
} from './employee.dto.js';

const employeeSelect = {
  id: true,
  employeeCode: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  dateOfBirth: true,
  gender: true,
  address: true,
  designation: true,
  departmentId: true,
  employeeRole: true,
  employmentType: true,
  employmentStatus: true,
  joiningDate: true,
  createdAt: true,
  updatedAt: true,
  department: { select: { id: true, name: true, code: true } },
} satisfies Prisma.EmployeeSelect;

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

function orderByField(
  field: EmployeeSortField,
  order: 'asc' | 'desc',
): Prisma.EmployeeOrderByWithRelationInput {
  switch (field) {
    case 'employeeCode': return { employeeCode: order };
    case 'firstName': return { firstName: order };
    case 'lastName': return { lastName: order };
    case 'email': return { email: order };
    case 'designation': return { designation: order };
    case 'joiningDate': return { joiningDate: order };
    case 'employmentStatus': return { employmentStatus: order };
    case 'createdAt': return { createdAt: order };
  }
}

@Injectable()
export class EmployeeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organization: HrOrganizationService,
  ) {}

  async list(query: EmployeeListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const search = query.search?.trim();
    const where: Prisma.EmployeeWhereInput = {
      organizationId,
      department: { is: { organizationId } },
      ...(search ? {
        OR: [
          { employeeCode: { contains: search, mode: 'insensitive' } },
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { designation: { contains: search, mode: 'insensitive' } },
        ],
      } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.status ? { employmentStatus: query.status } : {}),
      ...(query.employmentType ? { employmentType: query.employmentType } : {}),
    };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const order = query.sortOrder ?? 'desc';
    const sort = query.sortBy ?? 'createdAt';
    const [data, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        select: employeeSelect,
        orderBy: [orderByField(sort, order), { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.employee.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async get(id: string) {
    const organizationId = await this.organization.getOrganizationId();
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId, department: { is: { organizationId } } },
      select: employeeSelect,
    });
    if (!employee) throw new NotFoundException('Employee not found.');
    return employee;
  }

  async departments() {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.department.findMany({
      where: { organizationId },
      select: { id: true, name: true, code: true, isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  async create(input: CreateEmployeeDto) {
    const organizationId = await this.organization.getOrganizationId();
    this.assertValidDates(input);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.assertDepartment(tx, organizationId, input.departmentId);
        return tx.employee.create({
          data: {
            employeeCode: input.employeeCode.trim().toUpperCase(),
            organizationId,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            email: input.email.trim().toLowerCase(),
            phone: input.phone?.trim() || null,
            dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
            gender: input.gender?.trim() || null,
            address: input.address?.trim() || null,
            designation: input.designation.trim(),
            departmentId: input.departmentId,
            employeeRole: 'EMPLOYEE',
            employmentType: input.employmentType,
            employmentStatus: input.employmentStatus,
            joiningDate: new Date(input.joiningDate),
          },
          select: employeeSelect,
        });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('An employee with this employee code already exists.');
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateEmployeeDto) {
    const organizationId = await this.organization.getOrganizationId();
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.employee.findFirst({
          where: { id, organizationId, department: { is: { organizationId } } },
          select: { dateOfBirth: true, joiningDate: true, departmentId: true, employmentStatus: true },
        });
        if (!existing) throw new NotFoundException('Employee not found.');
        const departmentChanged = input.departmentId !== undefined && input.departmentId !== existing.departmentId;
        if (departmentChanged) {
          await this.assertDepartment(tx, organizationId, input.departmentId!);
        } else if (input.employmentStatus === 'ACTIVE' && existing.employmentStatus !== 'ACTIVE') {
          await this.assertDepartment(tx, organizationId, existing.departmentId);
        }
        this.assertValidDates(input, existing);

        const data: Prisma.EmployeeUpdateInput = {};
        if (input.employeeCode !== undefined) data.employeeCode = input.employeeCode.trim().toUpperCase();
        if (input.firstName !== undefined) data.firstName = input.firstName.trim();
        if (input.lastName !== undefined) data.lastName = input.lastName.trim();
        if (input.email !== undefined) data.email = input.email.trim().toLowerCase();
        if (input.phone !== undefined) data.phone = input.phone?.trim() || null;
        if (input.dateOfBirth !== undefined) data.dateOfBirth = input.dateOfBirth ? new Date(input.dateOfBirth) : null;
        if (input.gender !== undefined) data.gender = input.gender?.trim() || null;
        if (input.address !== undefined) data.address = input.address?.trim() || null;
        if (input.designation !== undefined) data.designation = input.designation.trim();
        if (input.departmentId !== undefined) data.department = { connect: { id: input.departmentId } };
        if (input.employmentType !== undefined) data.employmentType = input.employmentType;
        if (input.employmentStatus !== undefined) data.employmentStatus = input.employmentStatus;
        if (input.joiningDate !== undefined) data.joiningDate = new Date(input.joiningDate);
        if (Object.keys(data).length === 0) {
          throw new BadRequestException('At least one employee field must be provided.');
        }

        const employee = await tx.employee.update({ where: { id, organizationId }, data, select: employeeSelect });
        if (departmentChanged || (input.employmentStatus !== undefined && input.employmentStatus !== 'ACTIVE')) {
          await tx.department.updateMany({
            where: { organizationId, headEmployeeId: id },
            data: { headEmployeeId: null },
          });
        }
        return employee;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('An employee with this employee code already exists.');
      }
      throw error;
    }
  }

  async updateStatus(id: string, input: UpdateEmployeeStatusDto) {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.employee.findFirst({
        where: { id, organizationId, department: { is: { organizationId } } },
        select: { id: true, departmentId: true },
      });
      if (!existing) throw new NotFoundException('Employee not found.');
      if (input.employmentStatus === 'ACTIVE') {
        await this.assertDepartment(tx, organizationId, existing.departmentId);
      }
      const employee = await tx.employee.update({
        where: { id, organizationId },
        data: { employmentStatus: input.employmentStatus },
        select: employeeSelect,
      });
      if (input.employmentStatus !== 'ACTIVE') {
        await tx.department.updateMany({
          where: { organizationId, headEmployeeId: id },
          data: { headEmployeeId: null },
        });
      }
      return employee;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  private async assertDepartment(
    prisma: Prisma.TransactionClient,
    organizationId: string,
    departmentId: string,
  ): Promise<void> {
    const department = await prisma.department.findFirst({
      where: { id: departmentId, organizationId, isActive: true },
      select: { id: true },
    });
    if (!department) throw new BadRequestException('Select an active department in this organization.');
  }

  private assertValidDates(
    input: { dateOfBirth?: string | null; joiningDate?: string },
    existing?: { dateOfBirth: Date | null; joiningDate: Date },
  ): void {
    const dateOfBirth = input.dateOfBirth === undefined
      ? existing?.dateOfBirth
      : input.dateOfBirth === null ? null : new Date(input.dateOfBirth);
    const joiningDate = input.joiningDate ? new Date(input.joiningDate) : existing?.joiningDate;
    if (dateOfBirth && !Number.isFinite(dateOfBirth.getTime())) {
      throw new BadRequestException('Date of birth is invalid.');
    }
    if (joiningDate && !Number.isFinite(joiningDate.getTime())) {
      throw new BadRequestException('Joining date is invalid.');
    }
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (dateOfBirth && dateOfBirth >= today) {
      throw new BadRequestException('Date of birth must be before today.');
    }
    if (dateOfBirth && joiningDate && joiningDate < dateOfBirth) {
      throw new BadRequestException('Joining date cannot be before date of birth.');
    }
  }
}
