import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, EmploymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { AttendanceActionDto, AttendanceDateQueryDto, AttendanceListQueryDto, AttendanceMonthQueryDto, AttendanceSortField, AttendanceStatusInput, BulkAttendanceDto, CreateAttendanceDto, UpdateAttendanceDto } from './attendance.dto.js';
import { addCalendarDays, attendanceTimeZone, dateKeyFromDatabaseDate, dateKeyIsAfter, localTimeToUtc, monthDateKey, parseDateKey, todayInTimeZone } from './attendance-time.js';

const attendanceSelect = {
  id: true,
  organizationId: true,
  employeeId: true,
  attendanceDate: true,
  checkInAt: true,
  checkOutAt: true,
  workingMinutes: true,
  status: true,
  remarks: true,
  createdBy: true,
  updatedBy: true,
  createdAt: true,
  updatedAt: true,
  shiftScheduleId: true,
  lateMinutes: true,
  earlyDepartureMinutes: true,
  expectedWorkingMinutes: true,
  manuallyCorrected: true,
} satisfies Prisma.AttendanceSelect;

const attendanceWithEmployeeSelect = {
  ...attendanceSelect,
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
} satisfies Prisma.AttendanceSelect;

const activeEmploymentStatuses: EmploymentStatus[] = ['ACTIVE', 'ON_LEAVE'];
const noTimeStatuses: AttendanceStatus[] = ['ABSENT', 'ON_LEAVE', 'WEEK_OFF', 'HOLIDAY'];

type AttendanceInputTimes = {
  checkInTime?: string | null;
  checkOutTime?: string | null;
};

function isPrismaError(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

function toUtcDate(value: string) {
  return parseDateKey(value);
}

function getLocalMonthDate(date: string): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

function monthRange(month: number, year: number) {
  const first = monthDateKey(year, month, 1);
  const nextMonth = month === 12 ? monthDateKey(year + 1, 1, 1) : monthDateKey(year, month + 1, 1);
  return { first: toUtcDate(first), next: toUtcDate(nextMonth) };
}

function orderByField(field: AttendanceSortField, order: 'asc' | 'desc'): Prisma.EmployeeOrderByWithRelationInput[] {
  switch (field) {
    case 'firstName':
      return [{ firstName: order }, { lastName: order }];
    case 'lastName':
      return [{ lastName: order }, { firstName: order }];
    case 'department':
      return [{ department: { name: order } }, { employeeCode: 'asc' }];
    case 'joiningDate':
      return [{ joiningDate: order }, { employeeCode: 'asc' }];
    case 'employeeCode':
      return [{ employeeCode: order }];
  }
}

function normalizeRemarks(remarks?: string | null): string | null {
  return remarks?.trim() || null;
}

type PublishedShiftSchedule = {
  id: string;
  shiftDate: Date;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  isWeeklyOff: boolean;
  breakMinutes: number;
  expectedWorkingMinutes: number;
  lateGraceMinutes: number;
  earlyDepartureGraceMinutes: number;
  minimumHalfDayMinutes: number;
};

function scheduledShiftStart(schedule: PublishedShiftSchedule, timeZone: string): Date {
  return localTimeToUtc(dateKeyFromDatabaseDate(schedule.shiftDate), schedule.startTime, timeZone);
}

function scheduledShiftEnd(schedule: PublishedShiftSchedule, timeZone: string): Date {
  const date = dateKeyFromDatabaseDate(schedule.shiftDate);
  const shiftDate = schedule.isOvernight ? addCalendarDays(date, 1) : date;
  return localTimeToUtc(shiftDate, schedule.endTime, timeZone);
}

function shiftMetrics(schedule: PublishedShiftSchedule | null, checkInAt: Date | null, checkOutAt: Date | null, timeZone: string) {
  if (!schedule) {
    return {
      shiftScheduleId: null,
      lateMinutes: null,
      earlyDepartureMinutes: null,
      expectedWorkingMinutes: null,
    };
  }
  const start = scheduledShiftStart(schedule, timeZone);
  const end = scheduledShiftEnd(schedule, timeZone);
  const lateMinutes = checkInAt && !schedule.isWeeklyOff ? Math.max(0, Math.floor((checkInAt.getTime() - start.getTime()) / 60_000)) : null;
  const earlyDepartureMinutes = checkOutAt && !schedule.isWeeklyOff ? Math.max(0, Math.floor((end.getTime() - checkOutAt.getTime()) / 60_000)) : null;
  return {
    shiftScheduleId: schedule.id,
    lateMinutes,
    earlyDepartureMinutes,
    expectedWorkingMinutes: schedule.isWeeklyOff ? null : schedule.expectedWorkingMinutes,
  };
}

function scheduledWorkingMinutes(elapsedMinutes: number | null, schedule: PublishedShiftSchedule | null): number | null {
  if (elapsedMinutes === null) return null;
  return Math.max(0, elapsedMinutes - (schedule && !schedule.isWeeklyOff ? schedule.breakMinutes : 0));
}

function attendanceSnapshot(record: { id: string; attendanceDate: Date; checkInAt: Date | null; checkOutAt: Date | null; workingMinutes: number | null; status: AttendanceStatus; remarks: string | null; shiftScheduleId?: string | null; lateMinutes?: number | null; earlyDepartureMinutes?: number | null; expectedWorkingMinutes?: number | null; manuallyCorrected?: boolean }) {
  return {
    id: record.id,
    attendanceDate: dateKeyFromDatabaseDate(record.attendanceDate),
    checkInAt: record.checkInAt?.toISOString() ?? null,
    checkOutAt: record.checkOutAt?.toISOString() ?? null,
    workingMinutes: record.workingMinutes,
    status: record.status,
    remarks: record.remarks,
    shiftScheduleId: record.shiftScheduleId ?? null,
    lateMinutes: record.lateMinutes ?? null,
    earlyDepartureMinutes: record.earlyDepartureMinutes ?? null,
    expectedWorkingMinutes: record.expectedWorkingMinutes ?? null,
    manuallyCorrected: record.manuallyCorrected ?? false,
  };
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organization: HrOrganizationService,
  ) {}

  async list(query: AttendanceListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const attendanceDateKey = query.date ?? todayInTimeZone(timeZone);
    const attendanceDate = toUtcDate(attendanceDateKey);
    const today = todayInTimeZone(timeZone);
    this.assertNotFutureDate(attendanceDateKey, today);

    const attendanceFilter: Prisma.AttendanceWhereInput = {
      organizationId,
      attendanceDate,
      ...(query.status && query.status !== 'NOT_MARKED' ? { status: query.status } : {}),
    };
    const search = query.search?.trim();
    const where: Prisma.EmployeeWhereInput = {
      organizationId,
      employmentStatus: { in: activeEmploymentStatuses },
      joiningDate: { lte: attendanceDate },
      department: {
        is: {
          organizationId,
          ...(query.departmentId ? { id: query.departmentId } : {}),
        },
      },
      ...(search
        ? {
            OR: [{ employeeCode: { contains: search, mode: 'insensitive' } }, { firstName: { contains: search, mode: 'insensitive' } }, { lastName: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }],
          }
        : {}),
      ...(query.status === 'NOT_MARKED' ? { attendance: { none: attendanceFilter } } : query.status ? { attendance: { some: attendanceFilter } } : {}),
    };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const [employees, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { id: true, code: true, name: true } },
          attendance: {
            where: { organizationId, attendanceDate },
            take: 1,
            select: attendanceSelect,
          },
          openAttendance: {
            where: {
              organizationId,
              checkInAt: { not: null },
              checkOutAt: null,
            },
            orderBy: { attendanceDate: 'desc' },
            take: 1,
            select: attendanceSelect,
          },
        },
        orderBy: [...orderByField(query.sortBy ?? 'employeeCode', query.sortOrder ?? 'asc'), { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.employee.count({ where }),
    ]);

    return {
      date: attendanceDateKey,
      timeZone,
      data: employees.map(({ attendance, openAttendance, ...employee }) => ({
        employee,
        attendance: attendance[0] ?? null,
        openAttendance: openAttendance[0] ?? null,
        status: attendance[0]?.status ?? 'NOT_MARKED',
      })),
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
    const attendance = await this.prisma.attendance.findFirst({
      where: { id, organizationId },
      select: attendanceWithEmployeeSelect,
    });
    if (!attendance) throw new NotFoundException('Attendance record not found.');
    return attendance;
  }

  async overview(query: AttendanceDateQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const attendanceDateKey = query.date ?? todayInTimeZone(timeZone);
    const attendanceDate = toUtcDate(attendanceDateKey);
    const today = todayInTimeZone(timeZone);
    this.assertNotFutureDate(attendanceDateKey, today);

    const eligibleWhere: Prisma.EmployeeWhereInput = {
      organizationId,
      employmentStatus: { in: activeEmploymentStatuses },
      joiningDate: { lte: attendanceDate },
      department: { is: { organizationId } },
    };
    const attendanceWhere: Prisma.AttendanceWhereInput = {
      organizationId,
      attendanceDate,
      employee: { is: eligibleWhere },
    };
    const [eligibleEmployees, statusRows, completedAggregate, departmentRows, dailyAttendance, recentActivity] = await Promise.all([
      this.prisma.employee.count({ where: eligibleWhere }),
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: attendanceWhere,
        _count: { _all: true },
      }),
      this.prisma.attendance.aggregate({
        where: { ...attendanceWhere, workingMinutes: { not: null } },
        _avg: { workingMinutes: true },
      }),
      this.prisma.employee.groupBy({
        by: ['departmentId'],
        where: eligibleWhere,
        _count: { _all: true },
      }),
      this.prisma.attendance.findMany({
        where: attendanceWhere,
        select: {
          status: true,
          employee: { select: { departmentId: true } },
        },
      }),
      this.prisma.attendance.findMany({
        where: {
          organizationId,
          attendanceDate,
          OR: [{ checkInAt: { not: null } }, { checkOutAt: { not: null } }],
          employee: { is: eligibleWhere },
        },
        orderBy: { updatedAt: 'desc' },
        take: 8,
        select: attendanceWithEmployeeSelect,
      }),
    ]);

    const counts = new Map(statusRows.map((row) => [row.status, row._count._all]));
    const nonWorkingMarked = (counts.get('WEEK_OFF') ?? 0) + (counts.get('HOLIDAY') ?? 0) + (counts.get('ON_LEAVE') ?? 0);
    const workingEligibleEmployees = Math.max(0, eligibleEmployees - nonWorkingMarked);
    const present = counts.get('PRESENT') ?? 0;
    const late = counts.get('LATE') ?? 0;
    const halfDay = counts.get('HALF_DAY') ?? 0;
    const attended = present + late + halfDay * 0.5;
    const marked = statusRows.reduce((total, row) => total + row._count._all, 0);
    const departmentIds = departmentRows.map((row) => row.departmentId);
    const departments = departmentIds.length
      ? await this.prisma.department.findMany({
          where: { id: { in: departmentIds }, organizationId },
          select: { id: true, name: true },
        })
      : [];
    const departmentNames = new Map(departments.map((department) => [department.id, department.name]));
    const departmentCounts = new Map<
      string,
      {
        eligible: number;
        present: number;
        absent: number;
        late: number;
        halfDay: number;
        onLeave: number;
      }
    >();
    for (const row of departmentRows) {
      departmentCounts.set(row.departmentId, {
        eligible: row._count._all,
        present: 0,
        absent: 0,
        late: 0,
        halfDay: 0,
        onLeave: 0,
      });
    }
    for (const record of dailyAttendance) {
      const current = departmentCounts.get(record.employee.departmentId);
      if (!current) continue;
      if (record.status === 'PRESENT') current.present += 1;
      if (record.status === 'ABSENT') current.absent += 1;
      if (record.status === 'LATE') current.late += 1;
      if (record.status === 'HALF_DAY') current.halfDay += 1;
      if (record.status === 'ON_LEAVE') current.onLeave += 1;
      if (record.status === 'WEEK_OFF' || record.status === 'HOLIDAY' || record.status === 'ON_LEAVE') {
        current.eligible -= 1;
      }
    }

    return {
      date: attendanceDateKey,
      timeZone,
      statistics: {
        totalEligibleEmployees: eligibleEmployees,
        present,
        absent: counts.get('ABSENT') ?? 0,
        late,
        halfDay,
        onLeave: counts.get('ON_LEAVE') ?? 0,
        notMarked: Math.max(0, eligibleEmployees - marked),
        workingEligibleEmployees,
        averageWorkingMinutes: Math.round(completedAggregate._avg.workingMinutes ?? 0),
        attendancePercentage: workingEligibleEmployees ? Math.round((attended / workingEligibleEmployees) * 10000) / 100 : 0,
        attendancePercentageDefinition: 'Present and late records plus half-weighted half-days, divided by eligible employees excluding those marked on leave, week-off, or holiday.',
      },
      departmentDistribution: departmentRows.map((row) => {
        const values = departmentCounts.get(row.departmentId)!;
        const denominator = Math.max(0, values.eligible);
        return {
          departmentId: row.departmentId,
          departmentName: departmentNames.get(row.departmentId) ?? 'Unknown',
          eligibleEmployees: denominator,
          present: values.present,
          absent: values.absent,
          late: values.late,
          halfDay: values.halfDay,
          onLeave: values.onLeave,
          attendancePercentage: denominator ? Math.round(((values.present + values.late + values.halfDay * 0.5) / denominator) * 10000) / 100 : 0,
        };
      }),
      recentActivity: recentActivity.map((record) => ({
        ...record,
        employee: record.employee,
      })),
    };
  }

  async create(input: CreateAttendanceDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const attendanceDate = this.assertValidAttendanceDate(input.attendanceDate, timeZone);
    const times = this.parseAttendanceTimes(input.attendanceDate, input.status, input, timeZone, new Date());
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await this.assertEmployeeEligible(tx, organizationId, input.employeeId, attendanceDate);
          const schedule = await tx.shiftSchedule.findFirst({
            where: {
              organizationId,
              employeeId: input.employeeId,
              shiftDate: attendanceDate,
              status: 'PUBLISHED',
            },
          });
          const metrics = shiftMetrics(schedule, times.checkInAt, times.checkOutAt, timeZone);
          return tx.attendance.create({
            data: {
              organizationId,
              employeeId: input.employeeId,
              attendanceDate,
              checkInAt: times.checkInAt,
              checkOutAt: times.checkOutAt,
              workingMinutes: scheduledWorkingMinutes(times.workingMinutes, schedule),
              status: input.status,
              remarks: normalizeRemarks(input.remarks),
              ...metrics,
              createdBy: actor.keycloakId,
              updatedBy: actor.keycloakId,
            },
            select: attendanceWithEmployeeSelect,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('Attendance has already been marked for this employee and date.');
      }
      throw error;
    }
  }

  async update(id: string, input: UpdateAttendanceDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const attendanceDate = this.assertValidAttendanceDate(input.attendanceDate, timeZone);
    const times = this.parseAttendanceTimes(input.attendanceDate, input.status, input, timeZone, new Date());
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.attendance.findFirst({
            where: { id, organizationId },
            select: attendanceSelect,
          });
          if (!existing) throw new NotFoundException('Attendance record not found.');
          await this.assertEmployeeEligible(tx, organizationId, existing.employeeId, attendanceDate);
          const schedule =
            existing.shiftScheduleId && dateKeyFromDatabaseDate(existing.attendanceDate) === input.attendanceDate
              ? await tx.shiftSchedule.findFirst({
                  where: {
                    id: existing.shiftScheduleId,
                    organizationId,
                    employeeId: existing.employeeId,
                  },
                })
              : await tx.shiftSchedule.findFirst({
                  where: {
                    organizationId,
                    employeeId: existing.employeeId,
                    shiftDate: attendanceDate,
                    status: 'PUBLISHED',
                  },
                });
          const metrics = shiftMetrics(schedule, times.checkInAt, times.checkOutAt, timeZone);
          const updated = await tx.attendance.update({
            where: { id, organizationId },
            data: {
              attendanceDate,
              checkInAt: times.checkInAt,
              checkOutAt: times.checkOutAt,
              workingMinutes: scheduledWorkingMinutes(times.workingMinutes, schedule),
              status: input.status,
              remarks: normalizeRemarks(input.remarks),
              ...metrics,
              manuallyCorrected: true,
              updatedBy: actor.keycloakId,
            },
            select: attendanceWithEmployeeSelect,
          });
          await this.recordAudit(tx, organizationId, actor.keycloakId, 'attendance.corrected', existing, updated, input.reason);
          return updated;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('Attendance already exists for this employee and date.');
      }
      throw error;
    }
  }

  async bulk(input: BulkAttendanceDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const attendanceDate = this.assertValidAttendanceDate(input.attendanceDate, timeZone);
    if (new Set(input.employeeIds).size !== input.employeeIds.length) {
      throw new BadRequestException('Employee IDs must not contain duplicates.');
    }
    const times = this.parseAttendanceTimes(input.attendanceDate, input.status, input, timeZone, new Date());
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const employees = await tx.employee.findMany({
            where: {
              id: { in: input.employeeIds },
              organizationId,
              employmentStatus: { in: activeEmploymentStatuses },
              joiningDate: { lte: attendanceDate },
              department: { is: { organizationId } },
            },
            select: { id: true },
          });
          if (employees.length !== input.employeeIds.length) {
            throw new BadRequestException('Every selected employee must be eligible and belong to this organization.');
          }
          const existing = await tx.attendance.count({
            where: {
              organizationId,
              attendanceDate,
              employeeId: { in: input.employeeIds },
            },
          });
          if (existing) {
            throw new ConflictException('Bulk attendance cannot overwrite existing records; correct them individually.');
          }
          const schedules = await tx.shiftSchedule.findMany({
            where: {
              organizationId,
              employeeId: { in: input.employeeIds },
              shiftDate: attendanceDate,
              status: 'PUBLISHED',
            },
          });
          const schedulesByEmployee = new Map(schedules.map((schedule) => [schedule.employeeId, schedule]));
          const result = await tx.attendance.createMany({
            data: employees.map((employee) => ({
              organizationId,
              employeeId: employee.id,
              attendanceDate,
              checkInAt: times.checkInAt,
              checkOutAt: times.checkOutAt,
              workingMinutes: scheduledWorkingMinutes(times.workingMinutes, schedulesByEmployee.get(employee.id) ?? null),
              status: input.status,
              remarks: normalizeRemarks(input.remarks),
              ...shiftMetrics(schedulesByEmployee.get(employee.id) ?? null, times.checkInAt, times.checkOutAt, timeZone),
              createdBy: actor.keycloakId,
              updatedBy: actor.keycloakId,
            })),
          });
          return {
            created: result.count,
            attendanceDate: input.attendanceDate,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('One or more selected employees already have attendance for this date.');
      }
      throw error;
    }
  }

  async checkIn(input: AttendanceActionDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const now = new Date();
    const today = todayInTimeZone(timeZone, now);
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const schedule = await this.findScheduleForCheckIn(tx, organizationId, input.employeeId, today, now, timeZone);
          const attendanceDate = schedule?.shiftDate ?? toUtcDate(today);
          await this.assertEmployeeEligible(tx, organizationId, input.employeeId, attendanceDate);
          const existing = await tx.attendance.findFirst({
            where: {
              organizationId,
              employeeId: input.employeeId,
              OR: [{ attendanceDate }, { checkInAt: { not: null }, checkOutAt: null }],
            },
            select: { id: true },
          });
          if (existing) {
            throw new ConflictException('Attendance already exists for this employee today, or an earlier shift is still open; use a correction with a reason.');
          }
          const metrics = shiftMetrics(schedule, now, null, timeZone);
          const status = schedule && !schedule.isWeeklyOff && (metrics.lateMinutes ?? 0) > schedule.lateGraceMinutes ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
          return tx.attendance.create({
            data: {
              organizationId,
              employeeId: input.employeeId,
              attendanceDate,
              checkInAt: now,
              status,
              ...metrics,
              createdBy: actor.keycloakId,
              updatedBy: actor.keycloakId,
            },
            select: attendanceWithEmployeeSelect,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw new ConflictException('Attendance has already been marked for this employee today.');
      }
      throw error;
    }
  }

  async checkOut(input: AttendanceActionDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const now = new Date();
    const today = todayInTimeZone(timeZone, now);
    return this.prisma.$transaction(
      async (tx) => {
        const openRecord = await tx.attendance.findFirst({
          where: {
            organizationId,
            employeeId: input.employeeId,
            attendanceDate: { lte: toUtcDate(today) },
            checkInAt: { not: null },
            checkOutAt: null,
            employee: {
              is: {
                organizationId,
                department: { is: { organizationId } },
              },
            },
          },
          orderBy: { attendanceDate: 'desc' },
          select: attendanceSelect,
        });
        if (!openRecord?.checkInAt) {
          throw new ConflictException('Check-out requires an open attendance record with a check-in.');
        }
        if (now <= openRecord.checkInAt) {
          throw new BadRequestException('Check-out time must be after check-in time.');
        }
        const elapsedMinutes = Math.floor((now.getTime() - openRecord.checkInAt.getTime()) / 60_000);
        const schedule = openRecord.shiftScheduleId
          ? await tx.shiftSchedule.findFirst({
              where: {
                id: openRecord.shiftScheduleId,
                organizationId,
                employeeId: input.employeeId,
              },
            })
          : null;
        const workingMinutes = scheduledWorkingMinutes(elapsedMinutes, schedule) ?? elapsedMinutes;
        const metrics = shiftMetrics(schedule, openRecord.checkInAt, now, timeZone);
        const status = !openRecord.manuallyCorrected && schedule && !schedule.isWeeklyOff && workingMinutes < schedule.minimumHalfDayMinutes ? AttendanceStatus.HALF_DAY : openRecord.status;
        const updated = await tx.attendance.update({
          where: { id: openRecord.id, organizationId },
          data: {
            checkOutAt: now,
            workingMinutes,
            status,
            ...metrics,
            updatedBy: actor.keycloakId,
          },
          select: attendanceWithEmployeeSelect,
        });
        await this.recordAudit(tx, organizationId, actor.keycloakId, 'attendance.checked_out', openRecord, updated);
        return updated;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async employeeAttendance(employeeId: string, query: AttendanceMonthQueryDto & { page?: number; pageSize?: number }) {
    const organizationId = await this.organization.getOrganizationId();
    const period = this.resolveMonth(query);
    const range = monthRange(period.month, period.year);
    const employee = await this.prisma.employee.findFirst({
      where: {
        id: employeeId,
        organizationId,
        department: { is: { organizationId } },
      },
      select: { id: true },
    });
    if (!employee) throw new NotFoundException('Employee not found.');
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const where: Prisma.AttendanceWhereInput = {
      organizationId,
      employeeId,
      attendanceDate: { gte: range.first, lt: range.next },
    };
    const [data, total] = await Promise.all([
      this.prisma.attendance.findMany({
        where,
        select: attendanceSelect,
        orderBy: { attendanceDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.attendance.count({ where }),
    ]);
    return {
      month: period.month,
      year: period.year,
      data,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async employeeSummary(employeeId: string, query: AttendanceMonthQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const timeZone = attendanceTimeZone();
    const period = this.resolveMonth(query);
    const { first, next } = monthRange(period.month, period.year);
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
        employmentStatus: true,
        joiningDate: true,
        department: { select: { id: true, code: true, name: true } },
      },
    });
    if (!employee) throw new NotFoundException('Employee not found.');
    const records = await this.prisma.attendance.findMany({
      where: {
        organizationId,
        employeeId,
        attendanceDate: { gte: first, lt: next },
      },
      select: attendanceSelect,
      orderBy: { attendanceDate: 'asc' },
    });
    const recordByDate = new Map(records.map((record) => [dateKeyFromDatabaseDate(record.attendanceDate), record]));
    const today = todayInTimeZone(timeZone);
    const todayParts = getLocalMonthDate(today);
    const daysInMonth = new Date(Date.UTC(period.year, period.month, 0)).getUTCDate();
    const joinDate = employee.joiningDate.toISOString().slice(0, 10);
    const currentlyEligible = activeEmploymentStatuses.includes(employee.employmentStatus);
    const days = Array.from({ length: daysInMonth }, (_, index) => {
      const currentDate = monthDateKey(period.year, period.month, index + 1);
      const record = recordByDate.get(currentDate);
      const isPastOrToday = !dateKeyIsAfter(currentDate, today);
      const employed = !dateKeyIsAfter(joinDate, currentDate);
      const eligible = currentlyEligible && employed && isPastOrToday;
      return {
        date: currentDate,
        status: record?.status ?? (eligible ? 'NOT_MARKED' : null),
        workingDay: record?.status !== 'WEEK_OFF' && record?.status !== 'HOLIDAY' && record?.status !== 'ON_LEAVE',
        attendanceId: record?.id ?? null,
        checkInAt: record?.checkInAt ?? null,
        checkOutAt: record?.checkOutAt ?? null,
        workingMinutes: record?.workingMinutes ?? null,
        remarks: record?.remarks ?? null,
      };
    });
    const statuses = new Map<string, number>();
    for (const record of records) statuses.set(record.status, (statuses.get(record.status) ?? 0) + 1);
    const eligibleDays = days.filter((day) => day.status !== null && day.workingDay).length;
    const attended = (statuses.get('PRESENT') ?? 0) + (statuses.get('LATE') ?? 0) + (statuses.get('HALF_DAY') ?? 0) * 0.5;
    const workingMinutes = records.reduce((sum, record) => sum + (record.workingMinutes ?? 0), 0);
    const currentMonth = todayParts.year === period.year && todayParts.month === period.month;

    return {
      employee,
      month: period.month,
      year: period.year,
      timeZone,
      statistics: {
        present: statuses.get('PRESENT') ?? 0,
        absent: statuses.get('ABSENT') ?? 0,
        late: statuses.get('LATE') ?? 0,
        halfDay: statuses.get('HALF_DAY') ?? 0,
        onLeave: statuses.get('ON_LEAVE') ?? 0,
        weekOff: statuses.get('WEEK_OFF') ?? 0,
        holidays: statuses.get('HOLIDAY') ?? 0,
        notMarked: days.filter((day) => day.status === 'NOT_MARKED').length,
        eligibleWorkingDays: eligibleDays,
        attendancePercentage: eligibleDays ? Math.round((attended / eligibleDays) * 10000) / 100 : 0,
        totalWorkingMinutes: workingMinutes,
        currentMonth,
      },
      days,
      records,
    };
  }

  private assertNotFutureDate(attendanceDate: string, today: string): void {
    if (dateKeyIsAfter(attendanceDate, today)) {
      throw new BadRequestException('Attendance cannot be marked for a future date.');
    }
  }

  private resolveMonth(query: AttendanceMonthQueryDto): {
    month: number;
    year: number;
  } {
    const localToday = todayInTimeZone(attendanceTimeZone());
    const current = getLocalMonthDate(localToday);
    return {
      month: query.month ?? current.month,
      year: query.year ?? current.year,
    };
  }

  private assertValidAttendanceDate(attendanceDate: string, timeZone: string): Date {
    const parsed = toUtcDate(attendanceDate);
    this.assertNotFutureDate(attendanceDate, todayInTimeZone(timeZone));
    return parsed;
  }

  private async findScheduleForCheckIn(tx: Prisma.TransactionClient, organizationId: string, employeeId: string, today: string, now: Date, timeZone: string): Promise<PublishedShiftSchedule | null> {
    const yesterday = addCalendarDays(today, -1);
    const candidates = await tx.shiftSchedule.findMany({
      where: {
        organizationId,
        employeeId,
        shiftDate: { gte: toUtcDate(yesterday), lte: toUtcDate(today) },
        status: 'PUBLISHED',
      },
      orderBy: { shiftDate: 'desc' },
    });
    const previousOvernight = candidates.find((schedule) => {
      if (dateKeyFromDatabaseDate(schedule.shiftDate) !== yesterday || !schedule.isOvernight) return false;
      return now >= scheduledShiftStart(schedule, timeZone) && now <= scheduledShiftEnd(schedule, timeZone);
    });
    if (previousOvernight) return previousOvernight;
    return candidates.find((schedule) => dateKeyFromDatabaseDate(schedule.shiftDate) === today) ?? null;
  }

  private async assertEmployeeEligible(tx: Prisma.TransactionClient, organizationId: string, employeeId: string, attendanceDate: Date): Promise<void> {
    const employee = await tx.employee.findFirst({
      where: {
        id: employeeId,
        organizationId,
        employmentStatus: { in: activeEmploymentStatuses },
        joiningDate: { lte: attendanceDate },
        department: { is: { organizationId } },
      },
      select: { id: true },
    });
    if (!employee) {
      throw new BadRequestException('Employee must be active or on leave and employed on the attendance date.');
    }
  }

  private parseAttendanceTimes(
    attendanceDate: string,
    status: AttendanceStatusInput,
    input: AttendanceInputTimes,
    timeZone: string,
    now: Date,
  ): {
    checkInAt: Date | null;
    checkOutAt: Date | null;
    workingMinutes: number | null;
  } {
    const checkInTime = input.checkInTime || null;
    const checkOutTime = input.checkOutTime || null;
    if (noTimeStatuses.includes(status as AttendanceStatus)) {
      if (checkInTime || checkOutTime) {
        throw new BadRequestException(`${status.replace('_', ' ')} attendance cannot include check-in or check-out times.`);
      }
      return { checkInAt: null, checkOutAt: null, workingMinutes: null };
    }
    if (checkOutTime && !checkInTime) {
      throw new BadRequestException('A check-in time is required when a check-out time is provided.');
    }
    const checkInAt = checkInTime ? localTimeToUtc(attendanceDate, checkInTime, timeZone) : null;
    let checkOutAt: Date | null = null;
    if (checkInTime && checkOutTime) {
      checkOutAt = localTimeToUtc(attendanceDate, checkOutTime, timeZone);
      if (checkOutAt <= checkInAt!) {
        checkOutAt = localTimeToUtc(addCalendarDays(attendanceDate, 1), checkOutTime, timeZone);
      }
    }
    if (checkInAt && checkInAt > now) {
      throw new BadRequestException('Check-in time cannot be in the future.');
    }
    if (checkOutAt && checkOutAt > now) {
      throw new BadRequestException('Check-out time cannot be in the future.');
    }
    const workingMinutes = checkInAt && checkOutAt ? Math.floor((checkOutAt.getTime() - checkInAt.getTime()) / 60_000) : null;
    return { checkInAt, checkOutAt, workingMinutes };
  }

  private async recordAudit(tx: Prisma.TransactionClient, organizationId: string, actorKeycloakId: string, action: string, before: Parameters<typeof attendanceSnapshot>[0], after: Parameters<typeof attendanceSnapshot>[0], reason?: string): Promise<void> {
    const user = await tx.user.findUnique({
      where: { keycloakId: actorKeycloakId },
      select: { id: true },
    });
    await tx.auditEvent.create({
      data: {
        userId: user?.id ?? null,
        action,
        metadata: {
          organizationId,
          actorKeycloakId,
          attendanceId: after.id,
          reason: reason ?? null,
          before: attendanceSnapshot(before),
          after: attendanceSnapshot(after),
        },
      },
    });
  }
}
