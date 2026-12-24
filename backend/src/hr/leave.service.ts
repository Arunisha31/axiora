import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, EmploymentStatus, LeaveAttendanceReconciliationStatus, LeaveBalanceTransactionType, LeaveCalculationMethod, LeaveHalfDaySession, LeaveRequestStatus, Prisma, ShiftScheduleStatus } from '@prisma/client';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { addCalendarDays, attendanceTimeZone, dateKeyFromDatabaseDate, dateKeyIsAfter, parseDateKey, todayInTimeZone } from './attendance-time.js';
import { HrOrganizationService } from './hr-organization.service.js';
import type { ApproveLeaveDto, CancelLeaveDto, CreateLeaveRequestDto, CreateLeaveTypeDto, LeaveAttendanceResolutionDto, LeaveBalanceAdjustDto, LeaveBalanceInitializeDto, LeaveBalanceListQueryDto, LeaveCalendarQueryDto, LeaveRequestListQueryDto, LeaveTypeListQueryDto, RejectLeaveDto, UpdateLeaveTypeDto } from './leave.dto.js';

const requestInclude = {
  employee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      email: true,
      employmentStatus: true,
      joiningDate: true,
      department: { select: { id: true, code: true, name: true } },
    },
  },
  department: { select: { id: true, code: true, name: true } },
  leaveType: true,
  reconciliations: {
    orderBy: { attendanceDate: 'asc' as const },
    include: {
      attendance: {
        select: {
          id: true,
          status: true,
          checkInAt: true,
          checkOutAt: true,
          leaveRequestId: true,
        },
      },
    },
  },
  yearAllocations: { orderBy: { year: 'asc' as const } },
} satisfies Prisma.LeaveRequestInclude;

const balanceInclude = {
  employee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      department: { select: { id: true, name: true } },
    },
  },
  leaveType: true,
  transactions: {
    orderBy: { createdAt: 'desc' as const },
    take: 10,
  },
} satisfies Prisma.LeaveBalanceInclude;

const eligibleEmploymentStatuses: EmploymentStatus[] = ['ACTIVE', 'ON_LEAVE'];
const activeRequestStatuses: LeaveRequestStatus[] = ['PENDING', 'APPROVED'];
const reconciliationDoneStatuses: LeaveAttendanceReconciliationStatus[] = ['RECONCILED', 'RESOLVED_KEEP_EXISTING', 'RESOLVED_AS_LEAVE', 'CANCELLED'];
const systemActor = 'system:leave-reconciliation';

function isPrismaError(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

function decimal(value: Prisma.Decimal | number | string): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

function availableDays(balance: { allocatedDays: Prisma.Decimal; carriedForwardDays: Prisma.Decimal; usedDays: Prisma.Decimal; pendingDays: Prisma.Decimal }): Prisma.Decimal {
  return balance.allocatedDays.plus(balance.carriedForwardDays).minus(balance.usedDays).minus(balance.pendingDays);
}

function normalizedText(value?: string | null): string | null {
  return value?.trim() || null;
}

function monthRange(year: number, month: number): { first: string; last: string } {
  const first = `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-01`;
  const next = month === 12 ? `${year + 1}-01-01` : `${year}-${(month + 1).toString().padStart(2, '0')}-01`;
  const nextDate = parseDateKey(next);
  nextDate.setUTCDate(nextDate.getUTCDate() - 1);
  return { first, last: dateKeyFromDatabaseDate(nextDate) };
}

function dateKeysBetween(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let date = startDate;
  while (!dateKeyIsAfter(date, endDate)) {
    dates.push(date);
    date = addCalendarDays(date, 1);
  }
  return dates;
}

function requestedDaysByYear(startDate: string, endDate: string, isHalfDay: boolean): Map<number, Prisma.Decimal> {
  if (isHalfDay) return new Map([[Number(startDate.slice(0, 4)), decimal('0.5')]]);
  const result = new Map<number, Prisma.Decimal>();
  for (const date of dateKeysBetween(startDate, endDate)) {
    const year = Number(date.slice(0, 4));
    result.set(year, (result.get(year) ?? decimal(0)).plus(1));
  }
  return result;
}

function requestDays(startDate: string, endDate: string, isHalfDay: boolean): Prisma.Decimal {
  if (isHalfDay) return decimal('0.5');
  return decimal(dateKeysBetween(startDate, endDate).length);
}

function distributionForRequest(request: { startDate: Date; endDate: Date; isHalfDay: boolean; yearAllocations?: Array<{ year: number; requestedDays: Prisma.Decimal }> }): Map<number, Prisma.Decimal> {
  if (!request.yearAllocations?.length) {
    return requestedDaysByYear(dateKeyFromDatabaseDate(request.startDate), dateKeyFromDatabaseDate(request.endDate), request.isHalfDay);
  }
  return new Map(request.yearAllocations.map((allocation) => [allocation.year, allocation.requestedDays]));
}

function serializeBalance<
  T extends {
    allocatedDays: Prisma.Decimal;
    carriedForwardDays: Prisma.Decimal;
    usedDays: Prisma.Decimal;
    pendingDays: Prisma.Decimal;
  },
>(balance: T) {
  return {
    ...balance,
    allocatedDays: balance.allocatedDays.toFixed(2),
    carriedForwardDays: balance.carriedForwardDays.toFixed(2),
    usedDays: balance.usedDays.toFixed(2),
    pendingDays: balance.pendingDays.toFixed(2),
    availableDays: availableDays(balance).toFixed(2),
  };
}

function compareDecimal(value: Prisma.Decimal, other: Prisma.Decimal): number {
  return value.comparedTo(other);
}

@Injectable()
export class LeaveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organization: HrOrganizationService,
  ) {}

  async listTypes(query: LeaveTypeListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.leaveType.findMany({
      where: {
        organizationId,
        ...(query.includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async createType(input: CreateLeaveTypeDto) {
    const organizationId = await this.organization.getOrganizationId();
    this.validateCarryForward(input.allowCarryForward, input.maxCarryForwardDays);
    try {
      return await this.prisma.leaveType.create({
        data: {
          organizationId,
          name: input.name.trim(),
          code: input.code.trim().toUpperCase(),
          description: normalizedText(input.description),
          color: input.color,
          annualAllocationDays: decimal(input.annualAllocationDays),
          isPaid: input.isPaid,
          allowHalfDay: input.allowHalfDay,
          allowCarryForward: input.allowCarryForward,
          maxCarryForwardDays: decimal(input.maxCarryForwardDays),
        },
      });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('A leave type with this code or name already exists.');
      }
      throw error;
    }
  }

  async updateType(id: string, input: UpdateLeaveTypeDto) {
    const organizationId = await this.organization.getOrganizationId();
    const existing = await this.prisma.leaveType.findFirst({
      where: { id, organizationId },
    });
    if (!existing) throw new NotFoundException('Leave type not found.');
    const allowCarryForward = input.allowCarryForward ?? existing.allowCarryForward;
    const maxCarryForwardDays = input.maxCarryForwardDays ?? Number(existing.maxCarryForwardDays);
    this.validateCarryForward(allowCarryForward, maxCarryForwardDays);
    try {
      return await this.prisma.leaveType.update({
        where: { id, organizationId },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.code !== undefined ? { code: input.code.trim().toUpperCase() } : {}),
          ...(input.description !== undefined ? { description: normalizedText(input.description) } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
          ...(input.annualAllocationDays !== undefined ? { annualAllocationDays: decimal(input.annualAllocationDays) } : {}),
          ...(input.isPaid !== undefined ? { isPaid: input.isPaid } : {}),
          ...(input.allowHalfDay !== undefined ? { allowHalfDay: input.allowHalfDay } : {}),
          ...(input.allowCarryForward !== undefined ? { allowCarryForward: input.allowCarryForward } : {}),
          ...(input.maxCarryForwardDays !== undefined ? { maxCarryForwardDays: decimal(input.maxCarryForwardDays) } : {}),
        },
      });
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('A leave type with this code or name already exists.');
      }
      throw error;
    }
  }

  async updateTypeStatus(id: string, isActive: boolean) {
    const organizationId = await this.organization.getOrganizationId();
    const result = await this.prisma.leaveType.updateMany({
      where: { id, organizationId },
      data: { isActive },
    });
    if (!result.count) throw new NotFoundException('Leave type not found.');
    return this.prisma.leaveType.findFirst({ where: { id, organizationId } });
  }

  async listBalances(query: LeaveBalanceListQueryDto & { employeeId?: string }) {
    const organizationId = await this.organization.getOrganizationId();
    const year = query.year ?? Number(todayInTimeZone(attendanceTimeZone()).slice(0, 4));
    const search = query.search?.trim();
    const where: Prisma.LeaveBalanceWhereInput = {
      organizationId,
      year,
      ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.departmentId || search
        ? {
            employee: {
              is: {
                organizationId,
                ...(query.departmentId ? { departmentId: query.departmentId } : {}),
                ...(search
                  ? {
                      OR: [
                        {
                          employeeCode: {
                            contains: search,
                            mode: 'insensitive',
                          },
                        },
                        {
                          firstName: { contains: search, mode: 'insensitive' },
                        },
                        { lastName: { contains: search, mode: 'insensitive' } },
                      ],
                    }
                  : {}),
              },
            },
          }
        : {}),
    };
    const [balances, total] = await Promise.all([
      this.prisma.leaveBalance.findMany({
        where,
        include: balanceInclude,
        orderBy: [{ employee: { lastName: 'asc' } }, { leaveType: { name: 'asc' } }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.leaveBalance.count({ where }),
    ]);
    return {
      year,
      data: balances.map(serializeBalance),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async initializeBalances(input: LeaveBalanceInitializeDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const lastDate = parseDateKey(`${input.year}-12-31`);
    const employeeWhere: Prisma.EmployeeWhereInput = {
      organizationId,
      employmentStatus: { in: eligibleEmploymentStatuses },
      joiningDate: { lte: lastDate },
      ...(input.employeeIds ? { id: { in: input.employeeIds } } : {}),
      department: { is: { organizationId } },
    };
    return this.runTransaction(async (tx) => {
      const [employees, leaveTypes] = await Promise.all([tx.employee.findMany({ where: employeeWhere, select: { id: true } }), tx.leaveType.findMany({ where: { organizationId, isActive: true } })]);
      if (input.employeeIds && employees.length !== input.employeeIds.length) {
        throw new BadRequestException('Every selected employee must be eligible and belong to this organization.');
      }
      const previousBalances =
        input.year > 2000 && employees.length && leaveTypes.length
          ? await tx.leaveBalance.findMany({
              where: {
                organizationId,
                year: input.year - 1,
                employeeId: { in: employees.map((employee) => employee.id) },
                leaveTypeId: {
                  in: leaveTypes.map((leaveType) => leaveType.id),
                },
              },
            })
          : [];
      const previousByKey = new Map(previousBalances.map((balance) => [`${balance.employeeId}:${balance.leaveTypeId}`, balance]));
      let created = 0;
      let skipped = 0;
      for (const employee of employees) {
        for (const leaveType of leaveTypes) {
          const unique = {
            organizationId_employeeId_leaveTypeId_year: {
              organizationId,
              employeeId: employee.id,
              leaveTypeId: leaveType.id,
              year: input.year,
            },
          };
          const existing = await tx.leaveBalance.findUnique({
            where: unique,
            select: { id: true },
          });
          if (existing) {
            skipped += 1;
            continue;
          }
          const previous = previousByKey.get(`${employee.id}:${leaveType.id}`);
          const carriedForward = leaveType.isPaid && leaveType.allowCarryForward && previous ? Prisma.Decimal.min(Prisma.Decimal.max(availableDays(previous), decimal(0)), leaveType.maxCarryForwardDays) : decimal(0);
          const balance = await tx.leaveBalance.create({
            data: {
              organizationId,
              employeeId: employee.id,
              leaveTypeId: leaveType.id,
              year: input.year,
              allocatedDays: leaveType.annualAllocationDays,
              carriedForwardDays: carriedForward,
            },
          });
          await tx.leaveBalanceTransaction.create({
            data: {
              organizationId,
              employeeId: employee.id,
              balanceId: balance.id,
              type: LeaveBalanceTransactionType.INITIALIZATION,
              amountDays: leaveType.annualAllocationDays,
              actorKeycloakId: actor.keycloakId,
              metadata: { year: input.year, leaveTypeCode: leaveType.code },
            },
          });
          if (carriedForward.greaterThan(0)) {
            await tx.leaveBalanceTransaction.create({
              data: {
                organizationId,
                employeeId: employee.id,
                balanceId: balance.id,
                type: LeaveBalanceTransactionType.CARRY_FORWARD,
                amountDays: carriedForward,
                actorKeycloakId: actor.keycloakId,
                metadata: { fromYear: input.year - 1, toYear: input.year },
              },
            });
          }
          created += 1;
        }
      }
      return {
        year: input.year,
        created,
        skipped,
        employees: employees.length,
        leaveTypes: leaveTypes.length,
      };
    });
  }

  async adjustBalance(input: LeaveBalanceAdjustDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    return this.runTransaction(async (tx) => {
      const employee = await tx.employee.findFirst({
        where: {
          id: input.employeeId,
          organizationId,
          department: { is: { organizationId } },
        },
        select: { id: true },
      });
      if (!employee) throw new NotFoundException('Employee not found.');
      const leaveType = await tx.leaveType.findFirst({
        where: { id: input.leaveTypeId, organizationId },
        select: { id: true, isPaid: true },
      });
      if (!leaveType) throw new NotFoundException('Leave type not found.');
      const balance = await tx.leaveBalance.findUnique({
        where: {
          organizationId_employeeId_leaveTypeId_year: {
            organizationId,
            employeeId: input.employeeId,
            leaveTypeId: input.leaveTypeId,
            year: input.year,
          },
        },
      });
      if (!balance) throw new NotFoundException('Initialize this employee leave balance before adjusting it.');
      const amount = decimal(input.days);
      const previous = balance[input.field];
      const next = input.direction === 'ADD' ? previous.plus(amount) : previous.minus(amount);
      if (next.isNegative()) throw new BadRequestException('Leave balance fields cannot be negative.');
      const projected = {
        ...balance,
        [input.field]: next,
      };
      if (leaveType.isPaid && availableDays(projected).isNegative()) {
        throw new ConflictException('This adjustment would make the paid leave balance negative.');
      }
      const updated = await tx.leaveBalance.updateMany({
        where: {
          id: balance.id,
          [input.field]: previous,
          allocatedDays: balance.allocatedDays,
          carriedForwardDays: balance.carriedForwardDays,
          usedDays: balance.usedDays,
          pendingDays: balance.pendingDays,
        },
        data: {
          [input.field]: input.direction === 'ADD' ? { increment: amount } : { decrement: amount },
        },
      });
      if (!updated.count) throw new ConflictException('The balance changed concurrently. Refresh and retry.');
      const signedAmount = input.direction === 'ADD' ? amount : amount.negated();
      await tx.leaveBalanceTransaction.create({
        data: {
          organizationId,
          employeeId: input.employeeId,
          balanceId: balance.id,
          type: LeaveBalanceTransactionType.ADJUSTMENT,
          amountDays: signedAmount,
          reason: input.reason,
          actorKeycloakId: actor.keycloakId,
          metadata: {
            field: input.field,
            before: previous.toFixed(2),
            after: next.toFixed(2),
          },
        },
      });
      const result = await tx.leaveBalance.findUniqueOrThrow({
        where: { id: balance.id },
        include: balanceInclude,
      });
      return serializeBalance(result);
    });
  }

  async listRequests(query: LeaveRequestListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const dateFilters = this.requestDateFilters(query.fromDate, query.toDate);
    const search = query.search?.trim();
    const where: Prisma.LeaveRequestWhereInput = {
      organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
      ...(dateFilters ? { AND: dateFilters } : {}),
      ...(search
        ? {
            employee: {
              is: {
                OR: [{ employeeCode: { contains: search, mode: 'insensitive' } }, { firstName: { contains: search, mode: 'insensitive' } }, { lastName: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }],
              },
            },
          }
        : {}),
    };
    const orderBy: Prisma.LeaveRequestOrderByWithRelationInput[] =
      query.sortBy === 'employeeName'
        ? [{ employee: { lastName: query.sortOrder } }, { employee: { firstName: query.sortOrder } }]
        : [
            {
              [query.sortBy === 'requestedAt' ? 'createdAt' : query.sortBy]: query.sortOrder,
            },
          ];
    const [data, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        include: requestInclude,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);
    return {
      data: data.map((request) => ({
        ...request,
        requestedDays: request.requestedDays.toFixed(2),
      })),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async getRequest(id: string) {
    const organizationId = await this.organization.getOrganizationId();
    const request = await this.prisma.leaveRequest.findFirst({
      where: { id, organizationId },
      include: {
        ...requestInclude,
        balanceTransactions: {
          orderBy: { createdAt: 'asc' },
          include: { balance: { select: { year: true, leaveTypeId: true } } },
        },
      },
    });
    if (!request) throw new NotFoundException('Leave request not found.');
    return { ...request, requestedDays: request.requestedDays.toFixed(2) };
  }

  async createRequest(input: CreateLeaveRequestDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const start = parseDateKey(input.startDate);
    const end = parseDateKey(input.endDate);
    if (dateKeyIsAfter(input.startDate, input.endDate)) {
      throw new BadRequestException('The leave end date must be on or after the start date.');
    }
    if (input.isHalfDay && input.startDate !== input.endDate) {
      throw new BadRequestException('Half-day leave must have the same start and end date.');
    }
    if (input.isHalfDay && !input.halfDaySession) {
      throw new BadRequestException('Select a session for half-day leave.');
    }
    if (!input.isHalfDay && input.halfDaySession) {
      throw new BadRequestException('A half-day session is only valid for a half-day request.');
    }
    try {
      return await this.runTransaction(async (tx) => {
        const [employee, leaveType, overlapping] = await Promise.all([
          tx.employee.findFirst({
            where: {
              id: input.employeeId,
              organizationId,
              employmentStatus: { in: eligibleEmploymentStatuses },
              joiningDate: { lte: start },
              department: { is: { organizationId } },
            },
            select: { id: true, departmentId: true, joiningDate: true },
          }),
          tx.leaveType.findFirst({
            where: { id: input.leaveTypeId, organizationId },
          }),
          tx.leaveRequest.findFirst({
            where: {
              organizationId,
              employeeId: input.employeeId,
              status: { in: activeRequestStatuses },
              startDate: { lte: end },
              endDate: { gte: start },
            },
            select: { id: true },
          }),
        ]);
        if (!employee) {
          throw new BadRequestException('Employee must be active or on leave and employed by the start date.');
        }
        if (!leaveType?.isActive) throw new BadRequestException('Select an active leave type.');
        if (input.isHalfDay && !leaveType.allowHalfDay) {
          throw new BadRequestException('This leave type does not allow half-day requests.');
        }
        if (overlapping) {
          throw new ConflictException('This employee already has a pending or approved leave request for an overlapping date.');
        }
        const allocation = await this.calculateLeaveAllocation(tx, organizationId, employee.id, input.startDate, input.endDate, input.isHalfDay);
        if (allocation.days.lte(0)) {
          throw new BadRequestException('The selected date range contains no scheduled working days.');
        }
        const leaveRequest = await tx.leaveRequest.create({
          data: {
            organizationId,
            employeeId: employee.id,
            departmentId: employee.departmentId,
            leaveTypeId: leaveType.id,
            startDate: start,
            endDate: end,
            requestedDays: allocation.days,
            calculationMethod: allocation.method,
            isPaid: leaveType.isPaid,
            isHalfDay: input.isHalfDay,
            halfDaySession: input.isHalfDay ? (input.halfDaySession as LeaveHalfDaySession) : null,
            reason: input.reason.trim(),
            remarks: normalizedText(input.remarks),
            requestedBy: actor.keycloakId,
            yearAllocations: {
              create: [...allocation.distribution].map(([year, requestedDays]) => ({ year, requestedDays })),
            },
          },
        });
        if (leaveType.isPaid) {
          await this.changeReservedBalances(tx, organizationId, employee.id, leaveType.id, allocation.distribution, actor.keycloakId, leaveRequest.id, 'RESERVE');
        }
        await this.recordAudit(tx, actor.keycloakId, organizationId, 'leave.requested', {
          leaveRequestId: leaveRequest.id,
          employeeId: employee.id,
          leaveTypeId: leaveType.id,
          startDate: input.startDate,
          endDate: input.endDate,
          requestedDays: allocation.days.toFixed(2),
        });
        const result = await tx.leaveRequest.findFirstOrThrow({
          where: { id: leaveRequest.id, organizationId },
          include: requestInclude,
        });
        return { ...result, requestedDays: result.requestedDays.toFixed(2) };
      });
    } catch (error) {
      this.throwConcurrencyConflict(error);
    }
  }

  async approve(id: string, input: ApproveLeaveDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    return this.runTransaction(async (tx) => {
      const request = await this.findPendingRequest(tx, organizationId, id);
      if (request.isPaid) {
        await this.changeUsedBalances(tx, organizationId, request.employeeId, request.leaveTypeId, distributionForRequest(request), actor.keycloakId, request.id, 'APPROVE');
      }
      const updated = await tx.leaveRequest.updateMany({
        where: { id, organizationId, status: LeaveRequestStatus.PENDING },
        data: {
          status: LeaveRequestStatus.APPROVED,
          approvedBy: actor.keycloakId,
          approvedAt: new Date(),
          approvalRemarks: normalizedText(input.remarks),
        },
      });
      if (!updated.count) throw new ConflictException('Only pending leave requests can be approved.');
      await this.recordAudit(tx, actor.keycloakId, organizationId, 'leave.approved', {
        leaveRequestId: id,
        remarks: normalizedText(input.remarks),
      });
      const approved = await tx.leaveRequest.findFirstOrThrow({
        where: { id, organizationId },
        include: requestInclude,
      });
      if (!approved.isHalfDay) {
        await this.reconcileRequestInTransaction(tx, organizationId, approved, actor.keycloakId);
      }
      const result = await tx.leaveRequest.findFirstOrThrow({
        where: { id, organizationId },
        include: requestInclude,
      });
      return { ...result, requestedDays: result.requestedDays.toFixed(2) };
    });
  }

  async reject(id: string, input: RejectLeaveDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    return this.runTransaction(async (tx) => {
      const request = await this.findPendingRequest(tx, organizationId, id);
      if (request.isPaid) {
        await this.changeReservedBalances(tx, organizationId, request.employeeId, request.leaveTypeId, distributionForRequest(request), actor.keycloakId, request.id, 'RELEASE');
      }
      const updated = await tx.leaveRequest.updateMany({
        where: { id, organizationId, status: LeaveRequestStatus.PENDING },
        data: {
          status: LeaveRequestStatus.REJECTED,
          rejectedBy: actor.keycloakId,
          rejectedAt: new Date(),
          rejectionReason: input.reason.trim(),
        },
      });
      if (!updated.count) throw new ConflictException('Only pending leave requests can be rejected.');
      await this.recordAudit(tx, actor.keycloakId, organizationId, 'leave.rejected', {
        leaveRequestId: id,
        reason: input.reason.trim(),
      });
      return this.getRequestInTransaction(tx, organizationId, id);
    });
  }

  async cancel(id: string, input: CancelLeaveDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    return this.runTransaction(async (tx) => {
      const request = await tx.leaveRequest.findFirst({
        where: { id, organizationId },
        include: { leaveType: true, yearAllocations: true },
      });
      if (!request) throw new NotFoundException('Leave request not found.');
      if (request.status !== LeaveRequestStatus.PENDING && request.status !== LeaveRequestStatus.APPROVED) {
        throw new ConflictException('Only pending or approved leave requests can be cancelled.');
      }
      const distribution = distributionForRequest(request);
      if (request.isPaid) {
        await this.changeBalancesForCancellation(tx, organizationId, request.employeeId, request.leaveTypeId, distribution, actor.keycloakId, request.id, request.status);
      }
      if (request.status === LeaveRequestStatus.APPROVED && !request.isHalfDay) {
        await this.reverseGeneratedAttendance(tx, organizationId, request, actor.keycloakId);
      }
      const updated = await tx.leaveRequest.updateMany({
        where: {
          id,
          organizationId,
          status: request.status,
        },
        data: {
          status: LeaveRequestStatus.CANCELLED,
          cancelledBy: actor.keycloakId,
          cancelledAt: new Date(),
          cancellationReason: input.reason.trim(),
        },
      });
      if (!updated.count) throw new ConflictException('The leave request changed concurrently. Refresh and retry.');
      await this.recordAudit(tx, actor.keycloakId, organizationId, 'leave.cancelled', {
        leaveRequestId: id,
        previousStatus: request.status,
        reason: input.reason.trim(),
      });
      return this.getRequestInTransaction(tx, organizationId, id);
    });
  }

  async resolveAttendanceConflict(id: string, attendanceDate: string, input: LeaveAttendanceResolutionDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const date = parseDateKey(attendanceDate);
    return this.runTransaction(async (tx) => {
      const request = await tx.leaveRequest.findFirst({
        where: { id, organizationId },
        select: { id: true, employeeId: true, status: true, isHalfDay: true },
      });
      if (!request) throw new NotFoundException('Leave request not found.');
      if (request.status !== LeaveRequestStatus.APPROVED && request.status !== LeaveRequestStatus.CANCELLED) {
        throw new ConflictException('Attendance conflicts can only be resolved for approved or cancelled leave.');
      }
      const reconciliation = await tx.leaveAttendanceReconciliation.findFirst({
        where: {
          organizationId,
          leaveRequestId: id,
          attendanceDate: date,
          status: LeaveAttendanceReconciliationStatus.CONFLICT,
        },
      });
      if (!reconciliation) throw new NotFoundException('Unresolved attendance conflict not found.');
      if (input.resolution === 'KEEP_EXISTING') {
        await tx.leaveAttendanceReconciliation.update({
          where: { id: reconciliation.id },
          data: {
            status: LeaveAttendanceReconciliationStatus.RESOLVED_KEEP_EXISTING,
            resolutionReason: input.reason.trim(),
            resolvedBy: actor.keycloakId,
          },
        });
      } else {
        if (request.status !== LeaveRequestStatus.APPROVED) {
          throw new ConflictException('A cancelled leave request cannot be linked to attendance.');
        }
        if (request.isHalfDay) throw new BadRequestException('Half-day leave does not generate attendance records.');
        const attendance = reconciliation.attendanceId
          ? await tx.attendance.findFirst({
              where: {
                id: reconciliation.attendanceId,
                organizationId,
                employeeId: request.employeeId,
                attendanceDate: date,
              },
            })
          : null;
        if (!attendance || attendance.status !== AttendanceStatus.ON_LEAVE || attendance.checkInAt || attendance.checkOutAt || attendance.leaveRequestId) {
          throw new ConflictException('To link this record, first correct attendance to ON_LEAVE with no time entries, then retry.');
        }
        await tx.attendance.update({
          where: { id: attendance.id, organizationId },
          data: { leaveRequestId: id, updatedBy: actor.keycloakId },
        });
        await tx.leaveAttendanceReconciliation.update({
          where: { id: reconciliation.id },
          data: {
            status: LeaveAttendanceReconciliationStatus.RESOLVED_AS_LEAVE,
            resolutionReason: input.reason.trim(),
            resolvedBy: actor.keycloakId,
          },
        });
      }
      await this.recordAudit(tx, actor.keycloakId, organizationId, 'leave.attendance_conflict_resolved', {
        leaveRequestId: id,
        attendanceDate,
        resolution: input.resolution,
        reason: input.reason.trim(),
      });
      return this.getRequestInTransaction(tx, organizationId, id);
    });
  }

  async overview() {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const todayKey = todayInTimeZone(timeZone);
    const today = parseDateKey(todayKey);
    const upcomingEndKey = addCalendarDays(todayKey, 30);
    const upcomingEnd = parseDateKey(upcomingEndKey);
    const currentParts = {
      year: Number(todayKey.slice(0, 4)),
      month: Number(todayKey.slice(5, 7)),
    };
    const currentMonth = monthRange(currentParts.year, currentParts.month);
    const monthStart = parseDateKey(currentMonth.first);
    const monthEnd = parseDateKey(currentMonth.last);
    const approvedMonthWhere: Prisma.LeaveRequestWhereInput = {
      organizationId,
      status: LeaveRequestStatus.APPROVED,
      startDate: { lte: monthEnd },
      endDate: { gte: monthStart },
    };
    const [totalRequests, pendingRequests, approvedRequests, rejectedRequests, cancelledRequests, employeesOnLeaveToday, upcomingApprovedLeaveCount, upcomingApprovedLeaves, recentRequests, departmentRows, leaveTypeRows] = await Promise.all([
      this.prisma.leaveRequest.count({ where: { organizationId } }),
      this.prisma.leaveRequest.count({
        where: { organizationId, status: LeaveRequestStatus.PENDING },
      }),
      this.prisma.leaveRequest.count({
        where: { organizationId, status: LeaveRequestStatus.APPROVED },
      }),
      this.prisma.leaveRequest.count({
        where: { organizationId, status: LeaveRequestStatus.REJECTED },
      }),
      this.prisma.leaveRequest.count({
        where: { organizationId, status: LeaveRequestStatus.CANCELLED },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          organizationId,
          status: LeaveRequestStatus.APPROVED,
          startDate: { lte: today },
          endDate: { gte: today },
        },
        include: requestInclude,
        orderBy: [{ department: { name: 'asc' } }, { employee: { lastName: 'asc' } }],
      }),
      this.prisma.leaveRequest.count({
        where: {
          organizationId,
          status: LeaveRequestStatus.APPROVED,
          startDate: { gt: today, lte: upcomingEnd },
        },
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          organizationId,
          status: LeaveRequestStatus.APPROVED,
          startDate: { gt: today, lte: upcomingEnd },
        },
        include: requestInclude,
        orderBy: [{ startDate: 'asc' }, { employee: { lastName: 'asc' } }],
        take: 10,
      }),
      this.prisma.leaveRequest.findMany({
        where: { organizationId },
        include: requestInclude,
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.leaveRequest.groupBy({
        by: ['departmentId'],
        where: approvedMonthWhere,
        _count: { _all: true },
        _sum: { requestedDays: true },
      }),
      this.prisma.leaveRequest.groupBy({
        by: ['leaveTypeId'],
        where: { organizationId, status: LeaveRequestStatus.APPROVED },
        _count: { _all: true },
        _sum: { requestedDays: true },
      }),
    ]);
    const departmentIds = [...new Set(departmentRows.map((row) => row.departmentId))];
    const leaveTypeIds = [...new Set(leaveTypeRows.map((row) => row.leaveTypeId))];
    const [departments, leaveTypes] = await Promise.all([
      departmentIds.length
        ? this.prisma.department.findMany({
            where: { id: { in: departmentIds }, organizationId },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      leaveTypeIds.length
        ? this.prisma.leaveType.findMany({
            where: { id: { in: leaveTypeIds }, organizationId },
            select: { id: true, name: true, code: true, color: true },
          })
        : Promise.resolve([]),
    ]);
    const departmentNames = new Map(departments.map((department) => [department.id, department.name]));
    const leaveTypeMap = new Map(leaveTypes.map((leaveType) => [leaveType.id, leaveType]));
    const uniqueEmployeeIds = new Set(employeesOnLeaveToday.map((request) => request.employeeId));
    return {
      date: todayKey,
      timeZone,
      statistics: {
        totalRequests,
        pendingRequests,
        approvedRequests,
        rejectedRequests,
        cancelledRequests,
        employeesOnLeaveToday: uniqueEmployeeIds.size,
        upcomingApprovedLeaveCount,
      },
      departmentDistribution: departmentRows.map((row) => ({
        departmentId: row.departmentId,
        departmentName: departmentNames.get(row.departmentId) ?? 'Unknown',
        requestCount: row._count._all,
        approvedDays: row._sum.requestedDays?.toFixed(2) ?? '0.00',
      })),
      leaveTypeDistribution: leaveTypeRows.map((row) => ({
        leaveType: leaveTypeMap.get(row.leaveTypeId) ?? {
          id: row.leaveTypeId,
          name: 'Unknown',
          code: '—',
          color: '#64748b',
        },
        requestCount: row._count._all,
        approvedDays: row._sum.requestedDays?.toFixed(2) ?? '0.00',
      })),
      employeesOnLeave: employeesOnLeaveToday.map((request) => ({
        employee: request.employee,
        department: request.department,
        leaveType: request.leaveType,
        startDate: dateKeyFromDatabaseDate(request.startDate),
        endDate: dateKeyFromDatabaseDate(request.endDate),
        isHalfDay: request.isHalfDay,
        halfDaySession: request.halfDaySession,
      })),
      upcomingApprovedLeaves: upcomingApprovedLeaves.map((request) => ({
        ...request,
        startDate: dateKeyFromDatabaseDate(request.startDate),
        endDate: dateKeyFromDatabaseDate(request.endDate),
        requestedDays: request.requestedDays.toFixed(2),
      })),
      recentRequests: recentRequests.map((request) => ({
        ...request,
        startDate: dateKeyFromDatabaseDate(request.startDate),
        endDate: dateKeyFromDatabaseDate(request.endDate),
        requestedDays: request.requestedDays.toFixed(2),
      })),
    };
  }

  async calendar(query: LeaveCalendarQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const today = todayInTimeZone(timeZone);
    const year = query.year ?? Number(today.slice(0, 4));
    const month = query.month ?? Number(today.slice(5, 7));
    const range = monthRange(year, month);
    const first = parseDateKey(range.first);
    const last = parseDateKey(range.last);
    const where: Prisma.LeaveRequestWhereInput = {
      organizationId,
      status: LeaveRequestStatus.APPROVED,
      startDate: { lte: last },
      endDate: { gte: first },
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
    };
    const [requests, eligibleEmployees] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        include: requestInclude,
        orderBy: [{ startDate: 'asc' }, { employee: { lastName: 'asc' } }],
      }),
      this.prisma.employee.count({
        where: {
          organizationId,
          employmentStatus: { in: eligibleEmploymentStatuses },
          joiningDate: { lte: last },
          ...(query.departmentId ? { departmentId: query.departmentId } : {}),
          department: { is: { organizationId } },
        },
      }),
    ]);
    const days = dateKeysBetween(range.first, range.last).map((date) => {
      const activeRequests = requests.filter((request) => {
        const start = dateKeyFromDatabaseDate(request.startDate);
        const end = dateKeyFromDatabaseDate(request.endDate);
        return !dateKeyIsAfter(start, date) && !dateKeyIsAfter(date, end);
      });
      const fullDayCount = activeRequests.filter((request) => !request.isHalfDay).length;
      const halfDayCount = activeRequests.filter((request) => request.isHalfDay).length;
      return {
        date,
        employeesOnLeave: activeRequests.length,
        fullDayCount,
        halfDayCount,
        availableDayEquivalents: Math.max(0, eligibleEmployees - fullDayCount - halfDayCount * 0.5),
        leaves: activeRequests.map((request) => ({
          id: request.id,
          employee: request.employee,
          department: request.department,
          leaveType: request.leaveType,
          requestedDays: request.requestedDays.toFixed(2),
          isHalfDay: request.isHalfDay,
          halfDaySession: request.halfDaySession,
          startDate: dateKeyFromDatabaseDate(request.startDate),
          endDate: dateKeyFromDatabaseDate(request.endDate),
        })),
      };
    });
    return { year, month, timeZone, eligibleEmployees, days };
  }

  async employeeLeaveHistory(employeeId: string, query: LeaveRequestListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const employee = await this.findEmployeeInOrganization(employeeId, organizationId);
    const where = {
      organizationId,
      employeeId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
    } satisfies Prisma.LeaveRequestWhereInput;
    const [requests, balances, total] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        include: requestInclude,
        orderBy: { startDate: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.leaveBalance.findMany({
        where: {
          organizationId,
          employeeId,
          year: Number(todayInTimeZone(attendanceTimeZone()).slice(0, 4)),
        },
        include: { leaveType: true },
        orderBy: { leaveType: { name: 'asc' } },
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);
    return {
      employee,
      balances: balances.map(serializeBalance),
      requests: requests.map((request) => ({
        ...request,
        startDate: dateKeyFromDatabaseDate(request.startDate),
        endDate: dateKeyFromDatabaseDate(request.endDate),
        requestedDays: request.requestedDays.toFixed(2),
      })),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async employeeLeaveBalances(employeeId: string, year?: number) {
    const organizationId = await this.organization.getOrganizationId();
    const employee = await this.findEmployeeInOrganization(employeeId, organizationId);
    const selectedYear = year ?? Number(todayInTimeZone(attendanceTimeZone()).slice(0, 4));
    const balances = await this.prisma.leaveBalance.findMany({
      where: { organizationId, employeeId, year: selectedYear },
      include: { leaveType: true },
      orderBy: { leaveType: { name: 'asc' } },
    });
    return {
      employee,
      year: selectedYear,
      balances: balances.map(serializeBalance),
    };
  }

  async reconcileApprovedLeaves() {
    const organizationId = await this.organization.getOrganizationId();
    const todayKey = todayInTimeZone(attendanceTimeZone());
    const today = parseDateKey(todayKey);
    const requests = await this.prisma.leaveRequest.findMany({
      where: {
        organizationId,
        status: LeaveRequestStatus.APPROVED,
        isHalfDay: false,
        startDate: { lte: today },
      },
      include: { reconciliations: true },
      orderBy: [{ startDate: 'asc' }, { employeeId: 'asc' }],
    });
    let reconciled = 0;
    let conflicts = 0;
    let skipped = 0;
    for (const request of requests) {
      const start = dateKeyFromDatabaseDate(request.startDate);
      const end = dateKeyFromDatabaseDate(request.endDate);
      const through = dateKeyIsAfter(end, todayKey) ? todayKey : end;
      for (const date of dateKeysBetween(start, through)) {
        const prior = request.reconciliations.find((item) => dateKeyFromDatabaseDate(item.attendanceDate) === date);
        if (prior && reconciliationDoneStatuses.includes(prior.status)) {
          skipped += 1;
          continue;
        }
        try {
          const result = await this.runTransaction((tx) => this.reconcileDateInTransaction(tx, organizationId, request, date, systemActor));
          if (result === 'RECONCILED') reconciled += 1;
          else if (result === 'CONFLICT') conflicts += 1;
          else skipped += 1;
        } catch (error) {
          if (!isPrismaError(error, 'P2002') && !(error instanceof ConflictException)) throw error;
          const retry = await this.runTransaction((tx) => this.reconcileDateInTransaction(tx, organizationId, request, date, systemActor));
          if (retry === 'CONFLICT') conflicts += 1;
          else if (retry === 'RECONCILED') reconciled += 1;
          else skipped += 1;
        }
      }
    }
    return { date: todayKey, reconciled, conflicts, skipped };
  }

  private validateCarryForward(allowed: boolean, maximum: number): void {
    if (!allowed && maximum > 0) {
      throw new BadRequestException('Maximum carry-forward days must be zero when carry-forward is disabled.');
    }
  }

  private async runTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 30_000,
      });
    } catch (error) {
      this.throwConcurrencyConflict(error);
    }
  }

  private throwConcurrencyConflict(error: unknown): never {
    if (error instanceof ConflictException) throw error;
    if (isPrismaError(error, 'P2034')) {
      throw new ConflictException('A concurrent leave or balance update occurred. Refresh and retry.');
    }
    if (isPrismaError(error, 'P2002')) {
      throw new ConflictException('A conflicting leave or balance record already exists.');
    }
    throw error;
  }

  private requestDateFilters(from?: string, to?: string): Prisma.LeaveRequestWhereInput[] | null {
    if (from) parseDateKey(from);
    if (to) parseDateKey(to);
    if (from && to && dateKeyIsAfter(from, to)) {
      throw new BadRequestException('The from-date must not be after the to-date.');
    }
    if (from && to) {
      return [{ startDate: { lte: parseDateKey(to) } }, { endDate: { gte: parseDateKey(from) } }];
    }
    if (from) return [{ endDate: { gte: parseDateKey(from) } }];
    if (to) return [{ startDate: { lte: parseDateKey(to) } }];
    return null;
  }

  private async findEmployeeInOrganization(employeeId: string, organizationId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id: employeeId,
        organizationId,
        department: { is: { organizationId } },
      },
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        email: true,
        employmentStatus: true,
        joiningDate: true,
        department: { select: { id: true, code: true, name: true } },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found.');
    return employee;
  }

  private async calculateLeaveAllocation(
    tx: Prisma.TransactionClient,
    organizationId: string,
    employeeId: string,
    startDate: string,
    endDate: string,
    isHalfDay: boolean,
  ): Promise<{
    days: Prisma.Decimal;
    distribution: Map<number, Prisma.Decimal>;
    method: LeaveCalculationMethod;
  }> {
    const dates = dateKeysBetween(startDate, endDate);
    const schedules = await tx.shiftSchedule.findMany({
      where: {
        organizationId,
        employeeId,
        shiftDate: { gte: parseDateKey(startDate), lte: parseDateKey(endDate) },
        status: ShiftScheduleStatus.PUBLISHED,
      },
      select: { shiftDate: true, isWeeklyOff: true },
    });
    const schedulesByDate = new Map(schedules.map((schedule) => [dateKeyFromDatabaseDate(schedule.shiftDate), schedule]));
    if (schedulesByDate.size !== dates.length) {
      return {
        days: requestDays(startDate, endDate, isHalfDay),
        distribution: requestedDaysByYear(startDate, endDate, isHalfDay),
        method: LeaveCalculationMethod.CALENDAR_DAYS,
      };
    }
    if (isHalfDay && schedulesByDate.get(startDate)?.isWeeklyOff) {
      throw new BadRequestException('Half-day leave cannot be requested on a scheduled weekly-off day.');
    }
    const distribution = new Map<number, Prisma.Decimal>();
    for (const date of dates) {
      if (schedulesByDate.get(date)?.isWeeklyOff) continue;
      const year = Number(date.slice(0, 4));
      const amount = isHalfDay ? decimal('0.5') : decimal(1);
      distribution.set(year, (distribution.get(year) ?? decimal(0)).plus(amount));
    }
    const days = [...distribution.values()].reduce((total, amount) => total.plus(amount), decimal(0));
    return {
      days,
      distribution,
      method: LeaveCalculationMethod.SHIFT_WORKING_DAYS,
    };
  }

  private async findPendingRequest(tx: Prisma.TransactionClient, organizationId: string, id: string) {
    const request = await tx.leaveRequest.findFirst({
      where: { id, organizationId, status: LeaveRequestStatus.PENDING },
      include: { leaveType: true, yearAllocations: true },
    });
    if (request) return request;
    const existing = await tx.leaveRequest.findFirst({
      where: { id, organizationId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Leave request not found.');
    throw new ConflictException('Only pending leave requests can be decided.');
  }

  private async changeReservedBalances(tx: Prisma.TransactionClient, organizationId: string, employeeId: string, leaveTypeId: string, distribution: Map<number, Prisma.Decimal>, actorKeycloakId: string, leaveRequestId: string, action: 'RESERVE' | 'RELEASE'): Promise<void> {
    for (const [year, amount] of distribution) {
      const balance = await tx.leaveBalance.findUnique({
        where: {
          organizationId_employeeId_leaveTypeId_year: {
            organizationId,
            employeeId,
            leaveTypeId,
            year,
          },
        },
      });
      if (!balance) {
        throw new ConflictException(`Initialize the paid leave balance for ${year} before submitting this request.`);
      }
      if (action === 'RESERVE' && compareDecimal(availableDays(balance), amount) < 0) {
        throw new ConflictException(`Insufficient paid leave balance for ${year}.`);
      }
      const changed = await tx.leaveBalance.updateMany({
        where:
          action === 'RESERVE'
            ? {
                id: balance.id,
                allocatedDays: balance.allocatedDays,
                carriedForwardDays: balance.carriedForwardDays,
                usedDays: balance.usedDays,
                pendingDays: balance.pendingDays,
              }
            : { id: balance.id, pendingDays: { gte: amount } },
        data: {
          pendingDays: action === 'RESERVE' ? { increment: amount } : { decrement: amount },
        },
      });
      if (!changed.count) {
        throw new ConflictException('The pending leave balance changed concurrently. Refresh and retry.');
      }
      await tx.leaveBalanceTransaction.create({
        data: {
          organizationId,
          employeeId,
          balanceId: balance.id,
          leaveRequestId,
          type: action === 'RESERVE' ? LeaveBalanceTransactionType.REQUEST_RESERVED : LeaveBalanceTransactionType.RESERVATION_RELEASED,
          amountDays: amount,
          actorKeycloakId,
        },
      });
    }
  }

  private async changeUsedBalances(tx: Prisma.TransactionClient, organizationId: string, employeeId: string, leaveTypeId: string, distribution: Map<number, Prisma.Decimal>, actorKeycloakId: string, leaveRequestId: string, action: 'APPROVE'): Promise<void> {
    for (const [year, amount] of distribution) {
      const balance = await tx.leaveBalance.findUnique({
        where: {
          organizationId_employeeId_leaveTypeId_year: {
            organizationId,
            employeeId,
            leaveTypeId,
            year,
          },
        },
      });
      if (!balance) throw new ConflictException(`Paid leave balance for ${year} no longer exists.`);
      const changed = await tx.leaveBalance.updateMany({
        where: { id: balance.id, pendingDays: { gte: amount } },
        data: {
          pendingDays: { decrement: amount },
          usedDays: { increment: amount },
        },
      });
      if (!changed.count) {
        throw new ConflictException('The reserved balance is insufficient or was already processed.');
      }
      await tx.leaveBalanceTransaction.create({
        data: {
          organizationId,
          employeeId,
          balanceId: balance.id,
          leaveRequestId,
          type: LeaveBalanceTransactionType.LEAVE_APPROVED,
          amountDays: amount,
          actorKeycloakId,
          metadata: { action },
        },
      });
    }
  }

  private async changeBalancesForCancellation(tx: Prisma.TransactionClient, organizationId: string, employeeId: string, leaveTypeId: string, distribution: Map<number, Prisma.Decimal>, actorKeycloakId: string, leaveRequestId: string, status: LeaveRequestStatus): Promise<void> {
    for (const [year, amount] of distribution) {
      const balance = await tx.leaveBalance.findUnique({
        where: {
          organizationId_employeeId_leaveTypeId_year: {
            organizationId,
            employeeId,
            leaveTypeId,
            year,
          },
        },
      });
      if (!balance) throw new ConflictException(`Paid leave balance for ${year} no longer exists.`);
      const isPending = status === LeaveRequestStatus.PENDING;
      const changed = await tx.leaveBalance.updateMany({
        where: {
          id: balance.id,
          [isPending ? 'pendingDays' : 'usedDays']: { gte: amount },
        },
        data: isPending ? { pendingDays: { decrement: amount } } : { usedDays: { decrement: amount } },
      });
      if (!changed.count) {
        throw new ConflictException('The leave balance was already released or used balance cannot be restored.');
      }
      await tx.leaveBalanceTransaction.create({
        data: {
          organizationId,
          employeeId,
          balanceId: balance.id,
          leaveRequestId,
          type: isPending ? LeaveBalanceTransactionType.RESERVATION_RELEASED : LeaveBalanceTransactionType.LEAVE_CANCELLED,
          amountDays: amount,
          actorKeycloakId,
          metadata: { previousStatus: status },
        },
      });
    }
  }

  private async reconcileRequestInTransaction(
    tx: Prisma.TransactionClient,
    organizationId: string,
    request: {
      id: string;
      employeeId: string;
      startDate: Date;
      endDate: Date;
      isHalfDay: boolean;
    },
    actorKeycloakId: string,
  ): Promise<void> {
    if (request.isHalfDay) return;
    const today = todayInTimeZone(attendanceTimeZone());
    const start = dateKeyFromDatabaseDate(request.startDate);
    const end = dateKeyFromDatabaseDate(request.endDate);
    const through = dateKeyIsAfter(end, today) ? today : end;
    if (dateKeyIsAfter(start, through)) return;
    for (const date of dateKeysBetween(start, through)) {
      await this.reconcileDateInTransaction(tx, organizationId, request, date, actorKeycloakId);
    }
  }

  private async reconcileDateInTransaction(tx: Prisma.TransactionClient, organizationId: string, request: { id: string; employeeId: string }, dateKey: string, actorKeycloakId: string): Promise<'RECONCILED' | 'CONFLICT' | 'SKIPPED'> {
    const attendanceDate = parseDateKey(dateKey);
    const reconciliation = await tx.leaveAttendanceReconciliation.findUnique({
      where: {
        leaveRequestId_attendanceDate: {
          leaveRequestId: request.id,
          attendanceDate,
        },
      },
    });
    if (reconciliation) {
      if (reconciliation.status === LeaveAttendanceReconciliationStatus.CONFLICT) return 'CONFLICT';
      return 'SKIPPED';
    }
    const shiftSchedule = await tx.shiftSchedule.findFirst({
      where: {
        organizationId,
        employeeId: request.employeeId,
        shiftDate: attendanceDate,
        status: ShiftScheduleStatus.PUBLISHED,
      },
      select: { id: true, isWeeklyOff: true, expectedWorkingMinutes: true },
    });
    if (shiftSchedule?.isWeeklyOff) {
      await tx.leaveAttendanceReconciliation.create({
        data: {
          organizationId,
          leaveRequestId: request.id,
          attendanceDate,
          status: LeaveAttendanceReconciliationStatus.CANCELLED,
          resolutionReason: 'Scheduled weekly-off dates do not receive leave attendance records.',
          resolvedBy: actorKeycloakId,
        },
      });
      return 'SKIPPED';
    }
    const existing = await tx.attendance.findFirst({
      where: { organizationId, employeeId: request.employeeId, attendanceDate },
    });
    if (existing) {
      if (existing.leaveRequestId === request.id && existing.status === AttendanceStatus.ON_LEAVE && !existing.checkInAt && !existing.checkOutAt) {
        await tx.leaveAttendanceReconciliation.create({
          data: {
            organizationId,
            leaveRequestId: request.id,
            attendanceDate,
            attendanceId: existing.id,
            status: LeaveAttendanceReconciliationStatus.RECONCILED,
          },
        });
        return 'SKIPPED';
      }
      await tx.leaveAttendanceReconciliation.create({
        data: {
          organizationId,
          leaveRequestId: request.id,
          attendanceDate,
          attendanceId: existing.id,
          status: LeaveAttendanceReconciliationStatus.CONFLICT,
          conflictReason: `Attendance already exists with status ${existing.status}; no record was changed.`,
        },
      });
      return 'CONFLICT';
    }
    const generated = await tx.attendance.create({
      data: {
        organizationId,
        employeeId: request.employeeId,
        attendanceDate,
        status: AttendanceStatus.ON_LEAVE,
        remarks: `Generated from approved leave request ${request.id}.`,
        createdBy: actorKeycloakId,
        updatedBy: actorKeycloakId,
        leaveRequestId: request.id,
        shiftScheduleId: shiftSchedule?.id ?? null,
        expectedWorkingMinutes: shiftSchedule && !shiftSchedule.isWeeklyOff ? shiftSchedule.expectedWorkingMinutes : null,
      },
    });
    await tx.leaveAttendanceReconciliation.create({
      data: {
        organizationId,
        leaveRequestId: request.id,
        attendanceDate,
        attendanceId: generated.id,
        attendanceCreated: true,
        status: LeaveAttendanceReconciliationStatus.RECONCILED,
      },
    });
    await this.recordAudit(tx, actorKeycloakId, organizationId, 'leave.attendance_created', {
      leaveRequestId: request.id,
      attendanceId: generated.id,
      attendanceDate: dateKey,
      status: AttendanceStatus.ON_LEAVE,
    });
    return 'RECONCILED';
  }

  private async reverseGeneratedAttendance(tx: Prisma.TransactionClient, organizationId: string, request: { id: string }, actorKeycloakId: string): Promise<void> {
    const reconciliations = await tx.leaveAttendanceReconciliation.findMany({
      where: {
        organizationId,
        leaveRequestId: request.id,
        status: {
          in: [LeaveAttendanceReconciliationStatus.RECONCILED, LeaveAttendanceReconciliationStatus.RESOLVED_AS_LEAVE, LeaveAttendanceReconciliationStatus.CONFLICT],
        },
      },
    });
    for (const reconciliation of reconciliations) {
      if (reconciliation.status === LeaveAttendanceReconciliationStatus.CONFLICT) {
        await tx.leaveAttendanceReconciliation.update({
          where: { id: reconciliation.id },
          data: {
            conflictReason: 'Leave was cancelled while this date had an attendance conflict; review and resolve explicitly.',
          },
        });
        continue;
      }
      const attendance = reconciliation.attendanceId
        ? await tx.attendance.findFirst({
            where: {
              id: reconciliation.attendanceId,
              organizationId,
              leaveRequestId: request.id,
            },
          })
        : null;
      if (!reconciliation.attendanceCreated) {
        if (attendance?.leaveRequestId === request.id) {
          await this.recordAudit(tx, actorKeycloakId, organizationId, 'leave.attendance_unlinked', {
            leaveRequestId: request.id,
            attendanceId: attendance.id,
            attendanceDate: dateKeyFromDatabaseDate(attendance.attendanceDate),
            reason: 'Existing attendance was preserved when its leave request was cancelled.',
          });
          await tx.attendance.update({
            where: { id: attendance.id, organizationId },
            data: { leaveRequestId: null, updatedBy: actorKeycloakId },
          });
        }
        await tx.leaveAttendanceReconciliation.update({
          where: { id: reconciliation.id },
          data: {
            status: LeaveAttendanceReconciliationStatus.CANCELLED,
            resolutionReason: 'Existing attendance was preserved during leave cancellation.',
            resolvedBy: actorKeycloakId,
          },
        });
        continue;
      }
      if (attendance && attendance.status === AttendanceStatus.ON_LEAVE && !attendance.checkInAt && !attendance.checkOutAt) {
        await this.recordAudit(tx, actorKeycloakId, organizationId, 'leave.attendance_reversed', {
          leaveRequestId: request.id,
          attendanceId: attendance.id,
          attendanceDate: dateKeyFromDatabaseDate(attendance.attendanceDate),
          previousStatus: attendance.status,
          reason: 'Generated attendance was removed because its approved leave was cancelled.',
        });
        await tx.attendance.delete({
          where: { id: attendance.id, organizationId },
        });
        await tx.leaveAttendanceReconciliation.update({
          where: { id: reconciliation.id },
          data: {
            status: LeaveAttendanceReconciliationStatus.CANCELLED,
            attendanceId: null,
            resolutionReason: 'Generated attendance removed during leave cancellation.',
            resolvedBy: actorKeycloakId,
          },
        });
      } else {
        await tx.leaveAttendanceReconciliation.update({
          where: { id: reconciliation.id },
          data: {
            status: LeaveAttendanceReconciliationStatus.CONFLICT,
            conflictReason: 'Attendance was modified after leave reconciliation and was preserved during cancellation.',
          },
        });
      }
    }
  }

  private async getRequestInTransaction(tx: Prisma.TransactionClient, organizationId: string, id: string) {
    const request = await tx.leaveRequest.findFirstOrThrow({
      where: { id, organizationId },
      include: requestInclude,
    });
    return { ...request, requestedDays: request.requestedDays.toFixed(2) };
  }

  private async recordAudit(tx: Prisma.TransactionClient, actorKeycloakId: string, organizationId: string, action: string, metadata: Prisma.InputJsonObject): Promise<void> {
    const user = await tx.user.findUnique({
      where: { keycloakId: actorKeycloakId },
      select: { id: true },
    });
    await tx.auditEvent.create({
      data: {
        userId: user?.id ?? null,
        action,
        metadata: { ...metadata, organizationId, actorKeycloakId },
      },
    });
  }
}
