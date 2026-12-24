import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  EmploymentStatus,
  LeaveRequestStatus,
  Prisma,
  ShiftAssignmentStatus,
  ShiftPeriod,
  ShiftRotationStatus,
  ShiftScheduleStatus,
} from "@prisma/client";
import type { AuthenticatedIdentity } from "../auth/keycloak-jwt.strategy.js";
import { PrismaService } from "../prisma/prisma.service.js";
import {
  addCalendarDays,
  attendanceTimeZone,
  dateKeyFromDatabaseDate,
  dateKeyIsAfter,
  parseDateKey,
  todayInTimeZone,
} from "./attendance-time.js";
import { HrOrganizationService } from "./hr-organization.service.js";
import type {
  BulkShiftAssignmentDto,
  CreateShiftAssignmentDto,
  CreateShiftDto,
  CreateShiftRotationDto,
  EmployeeShiftHistoryQueryDto,
  PublishShiftRosterDto,
  ShiftDateRangeQueryDto,
  ShiftListQueryDto,
  ShiftRotationPreviewDto,
  UpdateShiftAssignmentDto,
  UpdateShiftDto,
} from "./shift.dto.js";

const activeEmploymentStatuses: EmploymentStatus[] = ["ACTIVE", "ON_LEAVE"];
const scheduleInclude = {
  employee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      employmentStatus: true,
      joiningDate: true,
      department: { select: { id: true, code: true, name: true } },
    },
  },
  department: { select: { id: true, code: true, name: true } },
  shift: true,
  attendanceRecords: {
    select: {
      id: true,
      attendanceDate: true,
      checkInAt: true,
      checkOutAt: true,
      workingMinutes: true,
      lateMinutes: true,
      earlyDepartureMinutes: true,
      expectedWorkingMinutes: true,
      status: true,
      manuallyCorrected: true,
    },
  },
} satisfies Prisma.ShiftScheduleInclude;
const assignmentInclude = {
  employee: {
    select: {
      id: true,
      employeeCode: true,
      firstName: true,
      lastName: true,
      employmentStatus: true,
      department: { select: { id: true, code: true, name: true } },
    },
  },
  department: { select: { id: true, code: true, name: true } },
  shift: true,
  schedules: { orderBy: { shiftDate: "asc" as const } },
} satisfies Prisma.ShiftAssignmentInclude;

function isPrismaError(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function minutesAt(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function shiftDuration(
  input: Pick<CreateShiftDto, "startTime" | "endTime" | "isOvernight">,
): number {
  const start = minutesAt(input.startTime);
  const end = minutesAt(input.endTime);
  if (input.isOvernight !== end <= start) {
    throw new BadRequestException(
      "Overnight must be enabled exactly when the shift ends at or before its start time.",
    );
  }
  const duration = end > start ? end - start : 1440 - start + end;
  if (duration <= 0 || duration > 1440)
    throw new BadRequestException(
      "Shift duration must be between 1 minute and 24 hours.",
    );
  return duration;
}

function validateShift(
  input: Pick<
    CreateShiftDto,
    | "startTime"
    | "endTime"
    | "isOvernight"
    | "breakMinutes"
    | "expectedWorkingMinutes"
    | "minimumHalfDayMinutes"
  >,
): void {
  const duration = shiftDuration(input);
  if (input.breakMinutes >= duration)
    throw new BadRequestException(
      "Break duration must be shorter than the shift.",
    );
  if (input.expectedWorkingMinutes > duration - input.breakMinutes) {
    throw new BadRequestException(
      "Expected working time cannot exceed shift duration after the break.",
    );
  }
  if (input.minimumHalfDayMinutes > input.expectedWorkingMinutes) {
    throw new BadRequestException(
      "Minimum half-day duration cannot exceed expected working time.",
    );
  }
}

function validateDays(workingDays: number[], weeklyOffDays: number[]): void {
  const working = new Set(workingDays);
  const off = new Set(weeklyOffDays);
  if (
    working.size !== workingDays.length ||
    off.size !== weeklyOffDays.length
  ) {
    throw new BadRequestException(
      "Working days and weekly-off days must not contain duplicates.",
    );
  }
  if (
    workingDays.some((day) => off.has(day)) ||
    new Set([...working, ...off]).size !== 7
  ) {
    throw new BadRequestException(
      "Working days and weekly-off days must be disjoint and cover all seven days.",
    );
  }
}

function dateKeysBetween(start: string, end: string): string[] {
  const result: string[] = [];
  for (
    let date = start;
    !dateKeyIsAfter(date, end);
    date = addCalendarDays(date, 1)
  )
    result.push(date);
  return result;
}

function weekday(date: string): number {
  return parseDateKey(date).getUTCDay();
}

function validateRange(start: string, end: string, maxDays = 366): string[] {
  parseDateKey(start);
  parseDateKey(end);
  if (dateKeyIsAfter(start, end))
    throw new BadRequestException(
      "The end date must be on or after the start date.",
    );
  const dates = dateKeysBetween(start, end);
  if (dates.length > maxDays)
    throw new BadRequestException(
      `A schedule range cannot exceed ${maxDays} days.`,
    );
  return dates;
}

function assertUniqueIds(ids: string[]): void {
  if (new Set(ids).size !== ids.length)
    throw new BadRequestException("IDs must not contain duplicates.");
}

function dateWhere(fromDate: string, toDate: string) {
  const dates = validateRange(fromDate, toDate, 62);
  return { start: parseDateKey(fromDate), end: parseDateKey(toDate), dates };
}

@Injectable()
export class ShiftService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organization: HrOrganizationService,
  ) {}

  async listShifts(query: ShiftListQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.shift.findMany({
      where: {
        organizationId,
        isLatest: true,
        ...(query.includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    });
  }

  async getShift(id: string) {
    const organizationId = await this.organization.getOrganizationId();
    const shift = await this.prisma.shift.findFirst({
      where: { id, organizationId },
    });
    if (!shift) throw new NotFoundException("Shift not found.");
    return shift;
  }

  async createShift(input: CreateShiftDto, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    validateShift(input);
    try {
      const shift = await this.prisma.shift.create({
        data: {
          organizationId,
          name: input.name.trim(),
          code: input.code.trim().toUpperCase(),
          period: input.period,
          description: input.description?.trim() || null,
          startTime: input.startTime,
          endTime: input.endTime,
          breakMinutes: input.breakMinutes,
          expectedWorkingMinutes: input.expectedWorkingMinutes,
          lateGraceMinutes: input.lateGraceMinutes,
          earlyDepartureGraceMinutes: input.earlyDepartureGraceMinutes,
          minimumHalfDayMinutes: input.minimumHalfDayMinutes,
          isOvernight: input.isOvernight,
          color: input.color,
          createdBy: actor.keycloakId,
          updatedBy: actor.keycloakId,
        },
      });
      await this.audit(actor.keycloakId, organizationId, "shift.created", {
        shiftId: shift.id,
        code: shift.code,
      });
      return shift;
    } catch (error) {
      if (isPrismaError(error, "P2002"))
        throw new ConflictException("A shift with this code already exists.");
      throw error;
    }
  }

  async updateShift(
    id: string,
    input: UpdateShiftDto,
    actor: AuthenticatedIdentity,
  ) {
    const organizationId = await this.organization.getOrganizationId();
    return this.transaction(async (tx) => {
      const existing = await tx.shift.findFirst({
        where: { id, organizationId, isLatest: true },
      });
      if (!existing)
        throw new NotFoundException("Current shift template not found.");
      const next = {
        name: input.name?.trim() ?? existing.name,
        code: input.code?.trim().toUpperCase() ?? existing.code,
        period: input.period ?? existing.period,
        description:
          input.description !== undefined
            ? input.description?.trim() || null
            : existing.description,
        startTime: input.startTime ?? existing.startTime,
        endTime: input.endTime ?? existing.endTime,
        breakMinutes: input.breakMinutes ?? existing.breakMinutes,
        expectedWorkingMinutes:
          input.expectedWorkingMinutes ?? existing.expectedWorkingMinutes,
        lateGraceMinutes: input.lateGraceMinutes ?? existing.lateGraceMinutes,
        earlyDepartureGraceMinutes:
          input.earlyDepartureGraceMinutes ??
          existing.earlyDepartureGraceMinutes,
        minimumHalfDayMinutes:
          input.minimumHalfDayMinutes ?? existing.minimumHalfDayMinutes,
        isOvernight: input.isOvernight ?? existing.isOvernight,
        color: input.color ?? existing.color,
      };
      validateShift(next);
      await tx.shift.update({
        where: { id: existing.id, organizationId },
        data: { isLatest: false, isActive: false, updatedBy: actor.keycloakId },
      });
      const shift = await tx.shift.create({
        data: {
          organizationId,
          ...next,
          version: existing.version + 1,
          isActive: existing.isActive,
          createdBy: actor.keycloakId,
          updatedBy: actor.keycloakId,
        },
      });
      await this.auditTx(
        tx,
        actor.keycloakId,
        organizationId,
        "shift.version_created",
        {
          previousShiftId: existing.id,
          shiftId: shift.id,
          version: shift.version,
        },
      );
      return shift;
    });
  }

  async setShiftStatus(
    id: string,
    isActive: boolean,
    actor: AuthenticatedIdentity,
  ) {
    const organizationId = await this.organization.getOrganizationId();
    const updated = await this.prisma.shift.updateMany({
      where: { id, organizationId, isLatest: true },
      data: { isActive, updatedBy: actor.keycloakId },
    });
    if (!updated.count)
      throw new NotFoundException("Current shift template not found.");
    await this.audit(
      actor.keycloakId,
      organizationId,
      isActive ? "shift.activated" : "shift.deactivated",
      { shiftId: id },
    );
    return this.prisma.shift.findFirst({ where: { id, organizationId } });
  }

  async listAssignments(query: ShiftDateRangeQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateWhere(query.fromDate, query.toDate);
    const search = query.search?.trim();
    const where: Prisma.ShiftAssignmentWhereInput = {
      organizationId,
      startDate: { lte: end },
      endDate: { gte: start },
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.shiftId ? { shiftId: query.shiftId } : {}),
      status: query.includeDraft
        ? { in: [ShiftAssignmentStatus.DRAFT, ShiftAssignmentStatus.PUBLISHED] }
        : ShiftAssignmentStatus.PUBLISHED,
      ...(search
        ? {
            employee: {
              is: {
                OR: [
                  { employeeCode: { contains: search, mode: "insensitive" } },
                  { firstName: { contains: search, mode: "insensitive" } },
                  { lastName: { contains: search, mode: "insensitive" } },
                ],
              },
            },
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.shiftAssignment.findMany({
        where,
        include: assignmentInclude,
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.shiftAssignment.count({ where }),
    ]);
    return {
      data,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async createAssignment(
    input: CreateShiftAssignmentDto,
    actor: AuthenticatedIdentity,
  ) {
    const organizationId = await this.organization.getOrganizationId();
    const dates = validateRange(input.startDate, input.endDate);
    validateDays(input.workingDays, input.weeklyOffDays);
    return this.transaction(async (tx) => {
      const result = await this.createAssignmentInTransaction(
        tx,
        organizationId,
        input,
        actor,
      );
      await this.auditTx(
        tx,
        actor.keycloakId,
        organizationId,
        "shift.assignment_created",
        {
          assignmentId: result.assignment.id,
          employeeId: input.employeeId,
          shiftId: input.shiftId,
          startDate: input.startDate,
          endDate: input.endDate,
        },
      );
      return { ...result.assignment, conflicts: result.conflicts };
    }, dates.length);
  }

  async createBulkAssignments(
    input: BulkShiftAssignmentDto,
    actor: AuthenticatedIdentity,
  ) {
    const organizationId = await this.organization.getOrganizationId();
    const dates = validateRange(input.startDate, input.endDate);
    if (dates.length * input.employeeIds.length > 10_000) {
      throw new BadRequestException(
        "Bulk assignment is limited to 10,000 employee-date entries per request.",
      );
    }
    validateDays(input.workingDays, input.weeklyOffDays);
    assertUniqueIds(input.employeeIds);
    return this.transaction(async (tx) => {
      const employees = await tx.employee.findMany({
        where: {
          id: { in: input.employeeIds },
          organizationId,
          employmentStatus: { in: activeEmploymentStatuses },
          joiningDate: { lte: parseDateKey(input.startDate) },
          department: { is: { organizationId } },
        },
        select: { id: true },
      });
      if (employees.length !== input.employeeIds.length) {
        throw new BadRequestException(
          "Every selected employee must be active or on leave and belong to this organization.",
        );
      }
      const created: Array<{
        assignmentId: string;
        employeeId: string;
        conflicts: Awaited<ReturnType<ShiftService["leaveConflicts"]>>;
      }> = [];
      for (const employeeId of input.employeeIds) {
        const result = await this.createAssignmentInTransaction(
          tx,
          organizationId,
          {
            employeeId,
            shiftId: input.shiftId,
            startDate: input.startDate,
            endDate: input.endDate,
            workingDays: input.workingDays,
            weeklyOffDays: input.weeklyOffDays,
            remarks: input.remarks,
            changeReason: input.changeReason,
          },
          actor,
        );
        created.push({
          assignmentId: result.assignment.id,
          employeeId,
          conflicts: result.conflicts,
        });
      }
      await this.auditTx(
        tx,
        actor.keycloakId,
        organizationId,
        "shift.bulk_assignment_created",
        {
          assignmentIds: created.map((item) => item.assignmentId),
          employeeIds: input.employeeIds,
        },
      );
      return { created: created.length, assignments: created };
    }, dates.length * input.employeeIds.length);
  }

  async updateAssignment(
    id: string,
    input: UpdateShiftAssignmentDto,
    actor: AuthenticatedIdentity,
  ) {
    const organizationId = await this.organization.getOrganizationId();
    return this.transaction(async (tx) => {
      const existing = await tx.shiftAssignment.findFirst({
        where: { id, organizationId },
        include: assignmentInclude,
      });
      if (!existing) throw new NotFoundException("Shift assignment not found.");
      if (input.cancel) {
        if (
          existing.status === ShiftAssignmentStatus.CANCELLED ||
          existing.status === ShiftAssignmentStatus.SUPERSEDED
        ) {
          throw new ConflictException(
            "This shift assignment is already closed.",
          );
        }
        if (
          existing.status === ShiftAssignmentStatus.PUBLISHED &&
          !input.changeReason?.trim()
        ) {
          throw new BadRequestException(
            "A reason is required to change a published schedule.",
          );
        }
        const today = parseDateKey(todayInTimeZone(attendanceTimeZone()));
        await tx.shiftSchedule.updateMany({
          where: {
            assignmentId: id,
            ...(existing.status === ShiftAssignmentStatus.PUBLISHED
              ? { shiftDate: { gte: today } }
              : {}),
            status: {
              in: [ShiftScheduleStatus.DRAFT, ShiftScheduleStatus.PUBLISHED],
            },
          },
          data: { status: ShiftScheduleStatus.CANCELLED },
        });
        await tx.shiftAssignment.update({
          where: { id, organizationId },
          data: {
            status: ShiftAssignmentStatus.CANCELLED,
            changeReason: input.changeReason?.trim() || null,
            updatedBy: actor.keycloakId,
          },
        });
        await this.auditTx(
          tx,
          actor.keycloakId,
          organizationId,
          "shift.assignment_cancelled",
          {
            assignmentId: id,
            reason: input.changeReason?.trim() ?? "Draft cancelled.",
          },
        );
        return { id, status: ShiftAssignmentStatus.CANCELLED };
      }
      if (existing.status === ShiftAssignmentStatus.PUBLISHED) {
        if (!input.changeReason?.trim())
          throw new BadRequestException(
            "A reason is required to change a published schedule.",
          );
        const result = await this.createAssignmentInTransaction(
          tx,
          organizationId,
          {
            employeeId: existing.employeeId,
            shiftId: input.shiftId ?? existing.shiftId,
            startDate:
              input.startDate ?? dateKeyFromDatabaseDate(existing.startDate),
            endDate: input.endDate ?? dateKeyFromDatabaseDate(existing.endDate),
            workingDays: input.workingDays ?? existing.workingDays,
            weeklyOffDays: input.weeklyOffDays ?? existing.weeklyOffDays,
            remarks: input.remarks ?? existing.remarks,
            replacesAssignmentId: existing.id,
            changeReason: input.changeReason,
          },
          actor,
        );
        return { ...result.assignment, conflicts: result.conflicts };
      }
      if (existing.status !== ShiftAssignmentStatus.DRAFT) {
        throw new ConflictException(
          "Only draft or published assignments can be changed.",
        );
      }
      const next = {
        shiftId: input.shiftId ?? existing.shiftId,
        startDate: input.startDate
          ? parseDateKey(input.startDate)
          : existing.startDate,
        endDate: input.endDate ? parseDateKey(input.endDate) : existing.endDate,
        workingDays: input.workingDays ?? existing.workingDays,
        weeklyOffDays: input.weeklyOffDays ?? existing.weeklyOffDays,
        remarks:
          input.remarks !== undefined
            ? input.remarks?.trim() || null
            : existing.remarks,
      };
      validateRange(
        dateKeyFromDatabaseDate(next.startDate),
        dateKeyFromDatabaseDate(next.endDate),
      );
      validateDays(next.workingDays, next.weeklyOffDays);
      const [shift, employee] = await Promise.all([
        tx.shift.findFirst({
          where: {
            id: next.shiftId,
            organizationId,
            isLatest: true,
            isActive: true,
          },
        }),
        tx.employee.findFirst({
          where: {
            id: existing.employeeId,
            organizationId,
            employmentStatus: { in: activeEmploymentStatuses },
          },
          select: { id: true },
        }),
      ]);
      if (!shift)
        throw new BadRequestException("Select an active shift template.");
      if (!employee)
        throw new BadRequestException(
          "Only active or on-leave employees can be scheduled.",
        );
      const dates = dateKeysBetween(
        dateKeyFromDatabaseDate(next.startDate),
        dateKeyFromDatabaseDate(next.endDate),
      );
      await tx.shiftSchedule.deleteMany({
        where: { assignmentId: id, status: ShiftScheduleStatus.DRAFT },
      });
      const updated = await tx.shiftAssignment.update({
        where: { id, organizationId },
        data: { ...next, updatedBy: actor.keycloakId },
      });
      await this.createScheduleRows(tx, organizationId, updated, shift);
      await this.auditTx(
        tx,
        actor.keycloakId,
        organizationId,
        "shift.draft_assignment_updated",
        { assignmentId: id },
      );
      const assignment = await tx.shiftAssignment.findFirstOrThrow({
        where: { id, organizationId },
        include: assignmentInclude,
      });
      const conflicts = await this.leaveConflicts(tx, organizationId, [
        { employeeId: existing.employeeId, dates },
      ]);
      return { ...assignment, conflicts };
    }, 366);
  }

  async publishRoster(
    input: PublishShiftRosterDto,
    actor: AuthenticatedIdentity,
  ) {
    const organizationId = await this.organization.getOrganizationId();
    assertUniqueIds(input.assignmentIds);
    return this.transaction(async (tx) => {
      const assignments = await tx.shiftAssignment.findMany({
        where: { id: { in: input.assignmentIds }, organizationId },
        include: { schedules: true },
      });
      if (assignments.length !== input.assignmentIds.length) {
        throw new NotFoundException(
          "One or more selected shift assignments were not found.",
        );
      }
      if (
        assignments.some(
          (assignment) => assignment.status !== ShiftAssignmentStatus.DRAFT,
        )
      ) {
        throw new ConflictException("Only draft schedules can be published.");
      }
      const resolutions = new Map(
        (input.leaveConflictResolutions ?? []).map((item) => [
          `${item.employeeId}:${item.shiftDate}`,
          item.reason.trim(),
        ]),
      );
      if (resolutions.size !== (input.leaveConflictResolutions ?? []).length) {
        throw new BadRequestException(
          "Only one resolution reason may be supplied for each employee and date.",
        );
      }
      const usedResolutions = new Set<string>();
      const conflictRows: Array<{
        employeeId: string;
        date: string;
        reason: string;
      }> = [];
      const warningRows: Array<{
        employeeId: string;
        date: string;
        message: string;
      }> = [];
      for (const assignment of assignments) {
        const dates = assignment.schedules
          .filter((schedule) => !schedule.isWeeklyOff)
          .map((schedule) => dateKeyFromDatabaseDate(schedule.shiftDate));
        const leaves = await this.leaveConflicts(tx, organizationId, [
          { employeeId: assignment.employeeId, dates },
        ]);
        for (const conflict of leaves.approvedConflicts) {
          const reason = resolutions.get(
            `${conflict.employeeId}:${conflict.date}`,
          );
          if (!reason) {
            conflictRows.push({
              ...conflict,
              reason:
                "Approved full-day leave; provide an explicit resolution reason to publish.",
            });
          } else {
            usedResolutions.add(`${conflict.employeeId}:${conflict.date}`);
            await tx.shiftSchedule.updateMany({
              where: {
                assignmentId: assignment.id,
                employeeId: conflict.employeeId,
                shiftDate: parseDateKey(conflict.date),
              },
              data: {
                leaveConflictReason: reason,
                leaveConflictResolvedBy: actor.keycloakId,
              },
            });
          }
        }
        warningRows.push(...leaves.warnings);
        const replacements = assignment.replacesAssignmentId;
        const overlaps = await tx.shiftSchedule.findMany({
          where: {
            organizationId,
            employeeId: assignment.employeeId,
            shiftDate: {
              gte: assignment.startDate,
              lte: assignment.endDate,
            },
            status: ShiftScheduleStatus.PUBLISHED,
            ...(replacements ? { assignmentId: { not: replacements } } : {}),
          },
          select: { id: true, shiftDate: true },
        });
        if (overlaps.length) {
          throw new ConflictException(
            `A published shift already exists for ${assignment.employeeId} on ${dateKeyFromDatabaseDate(overlaps[0].shiftDate)}.`,
          );
        }
      }
      if (usedResolutions.size !== resolutions.size) {
        throw new BadRequestException(
          "Every leave conflict resolution must match an approved full-day leave conflict in the selected schedules.",
        );
      }
      if (conflictRows.length) {
        throw new ConflictException({
          message:
            "Approved leave conflicts require explicit resolution before publishing.",
          conflicts: conflictRows,
        });
      }
      for (const assignment of assignments) {
        if (assignment.replacesAssignmentId) {
          await tx.shiftSchedule.updateMany({
            where: {
              assignmentId: assignment.replacesAssignmentId,
              employeeId: assignment.employeeId,
              status: ShiftScheduleStatus.PUBLISHED,
              shiftDate: {
                gte: parseDateKey(todayInTimeZone(attendanceTimeZone())),
              },
            },
            data: { status: ShiftScheduleStatus.SUPERSEDED },
          });
          await tx.shiftAssignment.updateMany({
            where: { id: assignment.replacesAssignmentId, organizationId },
            data: { status: ShiftAssignmentStatus.SUPERSEDED },
          });
        }
        await tx.shiftSchedule.updateMany({
          where: {
            assignmentId: assignment.id,
            status: ShiftScheduleStatus.DRAFT,
          },
          data: {
            status: ShiftScheduleStatus.PUBLISHED,
            publishedAt: new Date(),
            publishedBy: actor.keycloakId,
          },
        });
        await tx.shiftAssignment.update({
          where: { id: assignment.id, organizationId },
          data: {
            status: ShiftAssignmentStatus.PUBLISHED,
            publishedAt: new Date(),
            publishedBy: actor.keycloakId,
            updatedBy: actor.keycloakId,
          },
        });
      }
      await this.auditTx(
        tx,
        actor.keycloakId,
        organizationId,
        "shift.roster_published",
        {
          assignmentIds: input.assignmentIds,
          leaveWarnings: warningRows.length,
        },
      );
      return {
        published: assignments.length,
        leaveWarnings: warningRows,
        schedules: await tx.shiftSchedule.findMany({
          where: {
            assignmentId: { in: input.assignmentIds },
            status: ShiftScheduleStatus.PUBLISHED,
          },
          include: scheduleInclude,
          orderBy: [{ shiftDate: "asc" }, { employee: { lastName: "asc" } }],
        }),
      };
    }, 366 * input.assignmentIds.length);
  }

  async roster(query: ShiftDateRangeQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end, dates } = dateWhere(query.fromDate, query.toDate);
    const search = query.search?.trim();
    const employeeWhere: Prisma.EmployeeWhereInput = {
      organizationId,
      employmentStatus: { in: activeEmploymentStatuses },
      joiningDate: { lte: end },
      ...(query.employeeId ? { id: query.employeeId } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(search
        ? {
            OR: [
              { employeeCode: { contains: search, mode: "insensitive" } },
              { firstName: { contains: search, mode: "insensitive" } },
              { lastName: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
      department: { is: { organizationId } },
    };
    const [employees, totalEmployees] = await Promise.all([
      this.prisma.employee.findMany({
        where: employeeWhere,
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          department: { select: { id: true, code: true, name: true } },
        },
        orderBy: [
          { department: { name: "asc" } },
          { lastName: "asc" },
          { firstName: "asc" },
        ],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.employee.count({ where: employeeWhere }),
    ]);
    const employeeIds = employees.map((employee) => employee.id);
    const scheduleWhere: Prisma.ShiftScheduleWhereInput = {
      organizationId,
      employeeId: { in: employeeIds },
      shiftDate: { gte: start, lte: end },
      status: query.includeDraft
        ? { in: [ShiftScheduleStatus.DRAFT, ShiftScheduleStatus.PUBLISHED] }
        : ShiftScheduleStatus.PUBLISHED,
      ...(query.shiftId ? { shiftId: query.shiftId } : {}),
    };
    const [schedules, leaves, attendance] = await Promise.all([
      employeeIds.length
        ? this.prisma.shiftSchedule.findMany({
            where: scheduleWhere,
            include: {
              ...scheduleInclude,
              assignment: {
                select: { id: true, status: true, rotationId: true },
              },
            },
            orderBy: [{ shiftDate: "asc" }, { employee: { lastName: "asc" } }],
          })
        : Promise.resolve([]),
      employeeIds.length
        ? this.prisma.leaveRequest.findMany({
            where: {
              organizationId,
              employeeId: { in: employeeIds },
              status: {
                in: [LeaveRequestStatus.APPROVED, LeaveRequestStatus.PENDING],
              },
              startDate: { lte: end },
              endDate: { gte: start },
            },
            select: {
              id: true,
              employeeId: true,
              startDate: true,
              endDate: true,
              status: true,
              isHalfDay: true,
              halfDaySession: true,
              leaveType: { select: { name: true, code: true, color: true } },
            },
          })
        : Promise.resolve([]),
      employeeIds.length
        ? this.prisma.attendance.findMany({
            where: {
              organizationId,
              employeeId: { in: employeeIds },
              attendanceDate: { gte: start, lte: end },
            },
            select: {
              id: true,
              employeeId: true,
              attendanceDate: true,
              checkInAt: true,
              checkOutAt: true,
              workingMinutes: true,
              lateMinutes: true,
              earlyDepartureMinutes: true,
              status: true,
              manuallyCorrected: true,
            },
          })
        : Promise.resolve([]),
    ]);
    const scheduleByKey = new Map<string, (typeof schedules)[number]>();
    for (const schedule of schedules) {
      const key = `${schedule.employeeId}:${dateKeyFromDatabaseDate(schedule.shiftDate)}`;
      const current = scheduleByKey.get(key);
      if (
        !current ||
        (current.status !== ShiftScheduleStatus.DRAFT &&
          schedule.status === ShiftScheduleStatus.DRAFT)
      ) {
        scheduleByKey.set(key, schedule);
      }
    }
    const leaveRows = leaves.map((leave) => ({
      ...leave,
      startDate: dateKeyFromDatabaseDate(leave.startDate),
      endDate: dateKeyFromDatabaseDate(leave.endDate),
    }));
    return {
      fromDate: query.fromDate,
      toDate: query.toDate,
      timeZone: attendanceTimeZone(),
      dates,
      employees: employees.map((employee) => ({
        ...employee,
        days: dates.map((date) => ({
          date,
          schedule: scheduleByKey.get(`${employee.id}:${date}`) ?? null,
          leave:
            leaveRows.find(
              (leave) =>
                leave.employeeId === employee.id &&
                !dateKeyIsAfter(leave.startDate, date) &&
                !dateKeyIsAfter(date, leave.endDate),
            ) ?? null,
          attendance:
            attendance.find(
              (record) =>
                record.employeeId === employee.id &&
                dateKeyFromDatabaseDate(record.attendanceDate) === date,
            ) ?? null,
          state: scheduleByKey.has(`${employee.id}:${date}`)
            ? "SCHEDULED"
            : "UNASSIGNED",
        })),
      })),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total: totalEmployees,
        totalPages: Math.ceil(totalEmployees / query.pageSize),
      },
    };
  }

  async overview() {
    const organizationId = await this.organization.getOrganizationId();
    const todayKey = todayInTimeZone(attendanceTimeZone());
    const today = parseDateKey(todayKey);
    const upcoming = parseDateKey(addCalendarDays(todayKey, 7));
    const [
      activeShiftTypes,
      employees,
      todaySchedules,
      upcomingSchedules,
      leaveRequests,
      draftSchedules,
    ] = await Promise.all([
      this.prisma.shift.count({
        where: { organizationId, isLatest: true, isActive: true },
      }),
      this.prisma.employee.findMany({
        where: {
          organizationId,
          employmentStatus: { in: activeEmploymentStatuses },
          joiningDate: { lte: today },
          department: { is: { organizationId } },
        },
        select: { id: true, departmentId: true },
      }),
      this.prisma.shiftSchedule.findMany({
        where: {
          organizationId,
          shiftDate: today,
          status: ShiftScheduleStatus.PUBLISHED,
        },
        include: {
          shift: { select: { period: true } },
          employee: { select: { id: true, departmentId: true } },
          department: { select: { id: true, name: true } },
        },
      }),
      this.prisma.shiftSchedule.findMany({
        where: {
          organizationId,
          shiftDate: { gt: today, lte: upcoming },
          status: ShiftScheduleStatus.PUBLISHED,
          isWeeklyOff: false,
        },
        include: {
          employee: {
            select: { employeeCode: true, firstName: true, lastName: true },
          },
          department: { select: { name: true } },
          shift: {
            select: {
              name: true,
              code: true,
              color: true,
              startTime: true,
              endTime: true,
              isOvernight: true,
            },
          },
        },
        orderBy: [{ shiftDate: "asc" }, { employee: { lastName: "asc" } }],
        take: 20,
      }),
      this.prisma.leaveRequest.findMany({
        where: {
          organizationId,
          status: {
            in: [LeaveRequestStatus.APPROVED, LeaveRequestStatus.PENDING],
          },
          startDate: { lte: upcoming },
          endDate: { gte: today },
        },
        select: {
          employeeId: true,
          startDate: true,
          endDate: true,
          status: true,
          isHalfDay: true,
        },
      }),
      this.prisma.shiftSchedule.findMany({
        where: {
          organizationId,
          status: ShiftScheduleStatus.DRAFT,
          isWeeklyOff: false,
          shiftDate: { gte: today, lte: upcoming },
        },
        select: { employeeId: true, shiftDate: true, isWeeklyOff: true },
      }),
    ]);
    const currentPublished = todaySchedules.filter(
      (schedule) => !schedule.isWeeklyOff,
    );
    const weeklyOff = todaySchedules.filter((schedule) => schedule.isWeeklyOff);
    const onLeaveIds = new Set(
      leaveRequests
        .filter(
          (leave) =>
            leave.status === LeaveRequestStatus.APPROVED &&
            !leave.isHalfDay &&
            !dateKeyIsAfter(
              dateKeyFromDatabaseDate(leave.startDate),
              todayKey,
            ) &&
            !dateKeyIsAfter(todayKey, dateKeyFromDatabaseDate(leave.endDate)),
        )
        .map((leave) => leave.employeeId),
    );
    const scheduledIds = new Set(
      currentPublished.map((schedule) => schedule.employeeId),
    );
    const weeklyOffIds = new Set(
      weeklyOff.map((schedule) => schedule.employeeId),
    );
    const assigned = new Set([...scheduledIds, ...weeklyOffIds]);
    const unassignedEmployees = employees.filter(
      (employee) => !assigned.has(employee.id) && !onLeaveIds.has(employee.id),
    ).length;
    const departmentMap = new Map<
      string,
      {
        departmentId: string;
        departmentName: string;
        employees: number;
        scheduled: number;
        weeklyOff: number;
      }
    >();
    for (const schedule of todaySchedules) {
      const row = departmentMap.get(schedule.departmentId) ?? {
        departmentId: schedule.departmentId,
        departmentName: schedule.department.name,
        employees: employees.filter(
          (employee) => employee.departmentId === schedule.departmentId,
        ).length,
        scheduled: 0,
        weeklyOff: 0,
      };
      if (schedule.isWeeklyOff) row.weeklyOff += 1;
      else row.scheduled += 1;
      departmentMap.set(schedule.departmentId, row);
    }
    return {
      date: todayKey,
      timeZone: attendanceTimeZone(),
      statistics: {
        totalActiveShiftTypes: activeShiftTypes,
        employeesScheduledToday: new Set(
          currentPublished.map((schedule) => schedule.employeeId),
        ).size,
        morningEmployees: new Set(
          currentPublished
            .filter((schedule) => schedule.shift.period === ShiftPeriod.MORNING)
            .map((schedule) => schedule.employeeId),
        ).size,
        eveningEmployees: new Set(
          currentPublished
            .filter((schedule) => schedule.shift.period === ShiftPeriod.EVENING)
            .map((schedule) => schedule.employeeId),
        ).size,
        nightEmployees: new Set(
          currentPublished
            .filter((schedule) => schedule.shift.period === ShiftPeriod.NIGHT)
            .map((schedule) => schedule.employeeId),
        ).size,
        generalEmployees: new Set(
          currentPublished
            .filter((schedule) => schedule.shift.period === ShiftPeriod.GENERAL)
            .map((schedule) => schedule.employeeId),
        ).size,
        unassignedEmployees,
        employeesOnApprovedLeave: onLeaveIds.size,
        employeesOnWeeklyOff: weeklyOffIds.size,
        schedulingConflicts: draftSchedules.filter((schedule) =>
          leaveRequests.some(
            (leave) =>
              leave.status === LeaveRequestStatus.APPROVED &&
              !leave.isHalfDay &&
              leave.employeeId === schedule.employeeId &&
              !dateKeyIsAfter(
                dateKeyFromDatabaseDate(leave.startDate),
                dateKeyFromDatabaseDate(schedule.shiftDate),
              ) &&
              !dateKeyIsAfter(
                dateKeyFromDatabaseDate(schedule.shiftDate),
                dateKeyFromDatabaseDate(leave.endDate),
              ),
          ),
        ).length,
      },
      departmentCoverage: [...departmentMap.values()],
      upcomingAssignments: upcomingSchedules.map((schedule) => ({
        ...schedule,
        shiftDate: dateKeyFromDatabaseDate(schedule.shiftDate),
      })),
      upcomingLeaveWarnings: leaveRequests.filter(
        (leave) => leave.status === LeaveRequestStatus.PENDING,
      ).length,
    };
  }

  async createRotation(
    input: CreateShiftRotationDto,
    actor: AuthenticatedIdentity,
  ) {
    const organizationId = await this.organization.getOrganizationId();
    const dates = validateRange(input.startDate, input.endDate);
    if (dates.length * input.employeeIds.length > 10_000) {
      throw new BadRequestException(
        "A rotation is limited to 10,000 employee-date entries.",
      );
    }
    validateDays(input.workingDays, input.weeklyOffDays);
    assertUniqueIds(input.employeeIds);
    const totalPatternDays = input.patterns.reduce(
      (sum, item) => sum + item.durationDays,
      0,
    );
    if (totalPatternDays <= 0)
      throw new BadRequestException(
        "A rotation requires at least one valid shift pattern.",
      );
    return this.transaction(async (tx) => {
      const [employees, shifts] = await Promise.all([
        tx.employee.findMany({
          where: {
            id: { in: input.employeeIds },
            organizationId,
            employmentStatus: { in: activeEmploymentStatuses },
            joiningDate: { lte: parseDateKey(input.startDate) },
            department: { is: { organizationId } },
          },
          select: { id: true, departmentId: true },
        }),
        tx.shift.findMany({
          where: {
            id: { in: input.patterns.map((pattern) => pattern.shiftId) },
            organizationId,
            isLatest: true,
            isActive: true,
          },
          select: { id: true },
        }),
      ]);
      if (employees.length !== input.employeeIds.length)
        throw new BadRequestException(
          "Every rotation employee must be eligible and belong to this organization.",
        );
      if (
        new Set(shifts.map((shift) => shift.id)).size !==
        new Set(input.patterns.map((pattern) => pattern.shiftId)).size
      ) {
        throw new BadRequestException(
          "Every rotation pattern must reference an active shift in this organization.",
        );
      }
      const rotation = await tx.shiftRotation.create({
        data: {
          organizationId,
          name: input.name.trim(),
          startDate: parseDateKey(input.startDate),
          endDate: parseDateKey(input.endDate),
          workingDays: input.workingDays,
          weeklyOffDays: input.weeklyOffDays,
          status: ShiftAssignmentStatus.DRAFT,
          createdBy: actor.keycloakId,
          patterns: {
            create: input.patterns.map((pattern, index) => ({
              shiftId: pattern.shiftId,
              sequence: index + 1,
              durationDays: pattern.durationDays,
            })),
          },
          members: {
            create: employees.map((employee) => ({
              organizationId,
              employeeId: employee.id,
              departmentId: employee.departmentId,
            })),
          },
        },
        include: {
          patterns: { include: { shift: true }, orderBy: { sequence: "asc" } },
          members: true,
        },
      });
      await this.auditTx(
        tx,
        actor.keycloakId,
        organizationId,
        "shift.rotation_created",
        {
          rotationId: rotation.id,
          employeeIds: input.employeeIds,
        },
      );
      return { ...rotation, dates: dates.length };
    }, 366 * input.employeeIds.length);
  }

  async listRotations() {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.shiftRotation.findMany({
      where: { organizationId },
      include: {
        patterns: { include: { shift: true }, orderBy: { sequence: "asc" } },
        members: {
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                firstName: true,
                lastName: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async previewRotation(query: ShiftRotationPreviewDto) {
    const organizationId = await this.organization.getOrganizationId();
    const rotation = await this.prisma.shiftRotation.findFirst({
      where: { id: query.rotationId, organizationId },
      include: {
        patterns: { include: { shift: true }, orderBy: { sequence: "asc" } },
        members: {
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                firstName: true,
                lastName: true,
                departmentId: true,
              },
            },
          },
        },
      },
    });
    if (!rotation) throw new NotFoundException("Shift rotation not found.");
    const dates = validateRange(
      dateKeyFromDatabaseDate(rotation.startDate),
      dateKeyFromDatabaseDate(rotation.endDate),
    );
    const projected = rotation.members.flatMap((member) =>
      dates.map((date, index) => {
        const cycleLength = rotation.patterns.reduce(
          (sum, pattern) => sum + pattern.durationDays,
          0,
        );
        let cyclePosition = index % cycleLength;
        const pattern =
          rotation.patterns.find((item) => {
            if (cyclePosition < item.durationDays) return true;
            cyclePosition -= item.durationDays;
            return false;
          }) ?? rotation.patterns[0];
        return {
          employeeId: member.employeeId,
          employee: member.employee,
          date,
          shift: pattern.shift,
          isWeeklyOff: rotation.weeklyOffDays.includes(weekday(date)),
        };
      }),
    );
    const existing = await this.prisma.shiftSchedule.findMany({
      where: {
        organizationId,
        employeeId: { in: rotation.members.map((member) => member.employeeId) },
        shiftDate: { gte: rotation.startDate, lte: rotation.endDate },
        status: {
          in: [ShiftScheduleStatus.DRAFT, ShiftScheduleStatus.PUBLISHED],
        },
      },
      select: { employeeId: true, shiftDate: true, status: true },
    });
    const leaves = await this.prisma.leaveRequest.findMany({
      where: {
        organizationId,
        employeeId: { in: rotation.members.map((member) => member.employeeId) },
        status: {
          in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED],
        },
        startDate: { lte: rotation.endDate },
        endDate: { gte: rotation.startDate },
      },
      select: {
        employeeId: true,
        startDate: true,
        endDate: true,
        status: true,
        isHalfDay: true,
      },
    });
    const conflicts = projected.filter((item) =>
      existing.some(
        (schedule) =>
          schedule.employeeId === item.employeeId &&
          dateKeyFromDatabaseDate(schedule.shiftDate) === item.date,
      ),
    );
    const leaveWarnings = projected.filter(
      (item) =>
        !item.isWeeklyOff &&
        leaves.some(
          (leave) =>
            leave.employeeId === item.employeeId &&
            !dateKeyIsAfter(
              dateKeyFromDatabaseDate(leave.startDate),
              item.date,
            ) &&
            !dateKeyIsAfter(item.date, dateKeyFromDatabaseDate(leave.endDate)),
        ),
    );
    return {
      rotationId: rotation.id,
      dates: projected,
      conflicts,
      leaveWarnings,
      canGenerate: conflicts.length === 0,
    };
  }

  async generateRotation(id: string, actor: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    return this.transaction(async (tx) => {
      const rotation = await tx.shiftRotation.findFirst({
        where: { id, organizationId, status: ShiftRotationStatus.DRAFT },
        include: {
          patterns: { include: { shift: true }, orderBy: { sequence: "asc" } },
          members: {
            include: { employee: { select: { id: true, departmentId: true } } },
          },
        },
      });
      if (!rotation)
        throw new NotFoundException("Draft shift rotation not found.");
      const start = dateKeyFromDatabaseDate(rotation.startDate);
      const end = dateKeyFromDatabaseDate(rotation.endDate);
      const range = validateRange(start, end);
      const patternLength = rotation.patterns.reduce(
        (sum, pattern) => sum + pattern.durationDays,
        0,
      );
      if (!patternLength)
        throw new BadRequestException("The rotation has no shift patterns.");
      const assignments: string[] = [];
      for (const member of rotation.members) {
        let dayIndex = 0;
        while (dayIndex < range.length) {
          const cycleIndex = dayIndex % patternLength;
          let cursor = 0;
          const pattern =
            rotation.patterns.find((item) => {
              cursor += item.durationDays;
              return cycleIndex < cursor;
            }) ?? rotation.patterns[0];
          const daysUntilPatternEnds = cursor - cycleIndex;
          const daysUntilCycleEnds = patternLength - cycleIndex;
          const segmentLength = Math.min(
            daysUntilPatternEnds,
            daysUntilCycleEnds,
            range.length - dayIndex,
          );
          const segmentStart = range[dayIndex];
          const segmentEnd = range[dayIndex + segmentLength - 1];
          const created = await this.createAssignmentInTransaction(
            tx,
            organizationId,
            {
              employeeId: member.employee.id,
              shiftId: pattern.shiftId,
              startDate: segmentStart,
              endDate: segmentEnd,
              workingDays: rotation.workingDays,
              weeklyOffDays: rotation.weeklyOffDays,
              remarks: `Generated from rotation ${rotation.name}.`,
            },
            actor,
            id,
          );
          assignments.push(created.assignment.id);
          dayIndex += segmentLength;
        }
      }
      await tx.shiftRotation.update({
        where: { id, organizationId },
        data: { status: ShiftRotationStatus.GENERATED },
      });
      await this.auditTx(
        tx,
        actor.keycloakId,
        organizationId,
        "shift.rotation_generated",
        {
          rotationId: id,
          assignmentIds: assignments,
        },
      );
      return {
        rotationId: id,
        assignmentIds: assignments,
        generated: assignments.length,
      };
    }, 366 * 200);
  }

  async employeeShiftHistory(
    employeeId: string,
    query: EmployeeShiftHistoryQueryDto,
  ) {
    const organizationId = await this.organization.getOrganizationId();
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
        department: { select: { id: true, name: true } },
      },
    });
    if (!employee) throw new NotFoundException("Employee not found.");
    const year =
      query.year ?? Number(todayInTimeZone(attendanceTimeZone()).slice(0, 4));
    const start = parseDateKey(`${year}-01-01`);
    const end = parseDateKey(`${year}-12-31`);
    const schedules = await this.prisma.shiftSchedule.findMany({
      where: {
        organizationId,
        employeeId,
        shiftDate: { gte: start, lte: end },
        status: {
          in: [
            ShiftScheduleStatus.PUBLISHED,
            ShiftScheduleStatus.SUPERSEDED,
            ShiftScheduleStatus.CANCELLED,
          ],
        },
      },
      include: scheduleInclude,
      orderBy: { shiftDate: "desc" },
    });
    const today = todayInTimeZone(attendanceTimeZone());
    return {
      employee,
      year,
      currentShift:
        schedules.find(
          (schedule) =>
            schedule.status === ShiftScheduleStatus.PUBLISHED &&
            dateKeyFromDatabaseDate(schedule.shiftDate) === today,
        ) ?? null,
      upcomingShifts: schedules.filter(
        (schedule) =>
          schedule.status === ShiftScheduleStatus.PUBLISHED &&
          dateKeyIsAfter(dateKeyFromDatabaseDate(schedule.shiftDate), today),
      ),
      weeklyOffDays: [
        ...new Set(
          schedules
            .filter((schedule) => schedule.isWeeklyOff)
            .map((schedule) =>
              weekday(dateKeyFromDatabaseDate(schedule.shiftDate)),
            ),
        ),
      ],
      history: schedules,
    };
  }

  private async createAssignmentInTransaction(
    tx: Prisma.TransactionClient,
    organizationId: string,
    input: CreateShiftAssignmentDto,
    actor: AuthenticatedIdentity,
    rotationId?: string,
  ) {
    const dates = validateRange(input.startDate, input.endDate);
    validateDays(input.workingDays, input.weeklyOffDays);
    const [employee, shift] = await Promise.all([
      tx.employee.findFirst({
        where: {
          id: input.employeeId,
          organizationId,
          employmentStatus: { in: activeEmploymentStatuses },
          joiningDate: { lte: parseDateKey(input.startDate) },
          department: { is: { organizationId } },
        },
        select: { id: true, departmentId: true },
      }),
      tx.shift.findFirst({
        where: {
          id: input.shiftId,
          organizationId,
          isLatest: true,
          isActive: true,
        },
      }),
    ]);
    if (!employee)
      throw new BadRequestException(
        "Employee must be active or on leave, employed by the start date, and in this organization.",
      );
    if (!shift)
      throw new BadRequestException(
        "Select an active shift template in this organization.",
      );
    if (input.replacesAssignmentId) {
      const replaced = await tx.shiftAssignment.findFirst({
        where: {
          id: input.replacesAssignmentId,
          organizationId,
          employeeId: input.employeeId,
          status: ShiftAssignmentStatus.PUBLISHED,
        },
      });
      if (!replaced)
        throw new BadRequestException(
          "The schedule being replaced must be published for this employee.",
        );
    }
    const activeStatus: ShiftScheduleStatus[] = [
      ShiftScheduleStatus.DRAFT,
      ShiftScheduleStatus.PUBLISHED,
    ];
    const existing = await tx.shiftSchedule.findFirst({
      where: {
        organizationId,
        employeeId: input.employeeId,
        shiftDate: {
          gte: parseDateKey(input.startDate),
          lte: parseDateKey(input.endDate),
        },
        status: { in: activeStatus },
        ...(input.replacesAssignmentId
          ? { assignmentId: { not: input.replacesAssignmentId } }
          : {}),
      },
      select: { id: true, shiftDate: true, status: true },
    });
    if (existing) {
      throw new ConflictException(
        `An existing ${existing.status.toLowerCase()} schedule conflicts on ${dateKeyFromDatabaseDate(existing.shiftDate)}.`,
      );
    }
    const assignment = await tx.shiftAssignment.create({
      data: {
        organizationId,
        employeeId: employee.id,
        departmentId: employee.departmentId,
        shiftId: shift.id,
        rotationId,
        replacesAssignmentId: input.replacesAssignmentId,
        startDate: parseDateKey(input.startDate),
        endDate: parseDateKey(input.endDate),
        workingDays: input.workingDays,
        weeklyOffDays: input.weeklyOffDays,
        status: ShiftAssignmentStatus.DRAFT,
        remarks: input.remarks?.trim() || null,
        changeReason: input.changeReason?.trim() || null,
        createdBy: actor.keycloakId,
        updatedBy: actor.keycloakId,
      },
    });
    await this.createScheduleRows(tx, organizationId, assignment, shift);
    const conflicts = await this.leaveConflicts(tx, organizationId, [
      { employeeId: employee.id, dates },
    ]);
    const result = await tx.shiftAssignment.findFirstOrThrow({
      where: { id: assignment.id, organizationId },
      include: assignmentInclude,
    });
    return { assignment: result, conflicts };
  }

  private async createScheduleRows(
    tx: Prisma.TransactionClient,
    organizationId: string,
    assignment: {
      id: string;
      employeeId: string;
      departmentId: string;
      shiftId: string;
      startDate: Date;
      endDate: Date;
      workingDays: number[];
      weeklyOffDays: number[];
    },
    shift: {
      id: string;
      name: string;
      code: string;
      period: ShiftPeriod;
      startTime: string;
      endTime: string;
      breakMinutes: number;
      expectedWorkingMinutes: number;
      lateGraceMinutes: number;
      earlyDepartureGraceMinutes: number;
      minimumHalfDayMinutes: number;
      isOvernight: boolean;
    },
  ): Promise<void> {
    const start = dateKeyFromDatabaseDate(assignment.startDate);
    const end = dateKeyFromDatabaseDate(assignment.endDate);
    const dates = validateRange(start, end);
    await tx.shiftSchedule.createMany({
      data: dates.map((date) => ({
        organizationId,
        assignmentId: assignment.id,
        employeeId: assignment.employeeId,
        departmentId: assignment.departmentId,
        shiftId: shift.id,
        shiftDate: parseDateKey(date),
        shiftName: shift.name,
        shiftCode: shift.code,
        period: shift.period,
        startTime: shift.startTime,
        endTime: shift.endTime,
        breakMinutes: shift.breakMinutes,
        expectedWorkingMinutes: shift.expectedWorkingMinutes,
        lateGraceMinutes: shift.lateGraceMinutes,
        earlyDepartureGraceMinutes: shift.earlyDepartureGraceMinutes,
        minimumHalfDayMinutes: shift.minimumHalfDayMinutes,
        isOvernight: shift.isOvernight,
        isWeeklyOff: assignment.weeklyOffDays.includes(weekday(date)),
        status: ShiftScheduleStatus.DRAFT,
      })),
    });
  }

  private async leaveConflicts(
    tx: Prisma.TransactionClient,
    organizationId: string,
    ranges: Array<{ employeeId: string; dates: string[] }>,
  ) {
    const rows = ranges.flatMap((range) =>
      range.dates.map((date) => ({ employeeId: range.employeeId, date })),
    );
    if (!rows.length) return { approvedConflicts: [], warnings: [] };
    const employees = [...new Set(rows.map((row) => row.employeeId))];
    const dates = rows.map((row) => row.date).sort();
    const requests = await tx.leaveRequest.findMany({
      where: {
        organizationId,
        employeeId: { in: employees },
        status: {
          in: [LeaveRequestStatus.APPROVED, LeaveRequestStatus.PENDING],
        },
        startDate: { lte: parseDateKey(dates[dates.length - 1]) },
        endDate: { gte: parseDateKey(dates[0]) },
      },
      select: {
        id: true,
        employeeId: true,
        startDate: true,
        endDate: true,
        status: true,
        isHalfDay: true,
      },
    });
    const matched = rows.flatMap((row) =>
      requests
        .filter(
          (leave) =>
            leave.employeeId === row.employeeId &&
            !dateKeyIsAfter(
              dateKeyFromDatabaseDate(leave.startDate),
              row.date,
            ) &&
            !dateKeyIsAfter(row.date, dateKeyFromDatabaseDate(leave.endDate)),
        )
        .map((leave) => ({
          employeeId: row.employeeId,
          date: row.date,
          leaveRequestId: leave.id,
          isHalfDay: leave.isHalfDay,
          status: leave.status,
        })),
    );
    return {
      approvedConflicts: matched.filter(
        (row) => row.status === LeaveRequestStatus.APPROVED && !row.isHalfDay,
      ),
      warnings: matched.map(({ status, ...row }) => ({
        ...row,
        message:
          status === LeaveRequestStatus.PENDING
            ? "Pending leave request overlaps this schedule."
            : row.isHalfDay
              ? "Half-day approved leave overlaps this shift."
              : "Approved full-day leave overlaps this shift.",
      })),
    };
  }

  private async transaction<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
    timeoutScale = 1,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: Math.min(60_000, Math.max(30_000, timeoutScale * 100)),
      });
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      )
        throw error;
      if (isPrismaError(error, "P2034"))
        throw new ConflictException(
          "A concurrent scheduling change occurred. Refresh and retry.",
        );
      if (isPrismaError(error, "P2002"))
        throw new ConflictException(
          "A conflicting schedule record already exists.",
        );
      throw error;
    }
  }

  private async audit(
    actorKeycloakId: string,
    organizationId: string,
    action: string,
    metadata: Prisma.InputJsonObject,
  ) {
    await this.prisma.$transaction((tx) =>
      this.auditTx(tx, actorKeycloakId, organizationId, action, metadata),
    );
  }

  private async auditTx(
    tx: Prisma.TransactionClient,
    actorKeycloakId: string,
    organizationId: string,
    action: string,
    metadata: Prisma.InputJsonObject,
  ) {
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
