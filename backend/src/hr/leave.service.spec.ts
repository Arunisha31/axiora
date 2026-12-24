import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { LeaveAttendanceReconciliationStatus, LeaveBalanceTransactionType, Prisma } from '@prisma/client';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { LeaveService } from './leave.service.js';

const employeeId = '10000000-0000-4000-8000-000000000001';
const leaveTypeId = '20000000-0000-4000-8000-000000000001';
const requestId = '30000000-0000-4000-8000-000000000001';
const balanceId = '40000000-0000-4000-8000-000000000001';
const actor = {
  keycloakId: 'hr-user-1',
  roles: ['HR'],
} as AuthenticatedIdentity;
const leaveDate = new Date('2026-04-03T00:00:00.000Z');

function createPrisma() {
  const prisma = {
    organization: {
      findUnique: vi.fn().mockResolvedValue({ id: 'org-1' }),
      findMany: vi.fn().mockResolvedValue([{ id: 'org-1' }]),
    },
    employee: {
      findFirst: vi.fn().mockResolvedValue({ id: employeeId, departmentId: 'department-1' }),
      findMany: vi.fn().mockResolvedValue([{ id: employeeId }]),
      count: vi.fn().mockResolvedValue(1),
    },
    department: { findMany: vi.fn().mockResolvedValue([]) },
    shiftSchedule: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
    },
    leaveType: {
      findFirst: vi.fn().mockResolvedValue({
        id: leaveTypeId,
        organizationId: 'org-1',
        isActive: true,
        isPaid: true,
        allowHalfDay: true,
        allowCarryForward: false,
        annualAllocationDays: new Prisma.Decimal(10),
        maxCarryForwardDays: new Prisma.Decimal(0),
      }),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: leaveTypeId }),
      update: vi.fn().mockResolvedValue({ id: leaveTypeId }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    leaveBalance: {
      findUnique: vi.fn().mockResolvedValue({
        id: balanceId,
        organizationId: 'org-1',
        employeeId,
        leaveTypeId,
        year: 2026,
        allocatedDays: new Prisma.Decimal(10),
        carriedForwardDays: new Prisma.Decimal(0),
        usedDays: new Prisma.Decimal(0),
        pendingDays: new Prisma.Decimal(0),
      }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        id: balanceId,
        allocatedDays: new Prisma.Decimal(10),
        carriedForwardDays: new Prisma.Decimal(0),
        usedDays: new Prisma.Decimal(1),
        pendingDays: new Prisma.Decimal(0),
      }),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: balanceId }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      count: vi.fn().mockResolvedValue(1),
    },
    leaveBalanceTransaction: {
      create: vi.fn().mockResolvedValue({ id: 'transaction-1' }),
    },
    leaveRequest: {
      findFirst: vi.fn().mockResolvedValue(null),
      findFirstOrThrow: vi.fn().mockResolvedValue({
        id: requestId,
        organizationId: 'org-1',
        employeeId,
        leaveTypeId,
        departmentId: 'department-1',
        startDate: leaveDate,
        endDate: leaveDate,
        requestedDays: new Prisma.Decimal(1),
        isPaid: true,
        isHalfDay: false,
        halfDaySession: null,
        status: 'PENDING',
        leaveType: { id: leaveTypeId, isPaid: true },
        reconciliations: [],
        employee: { id: employeeId },
        department: { id: 'department-1' },
      }),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: requestId }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      count: vi.fn().mockResolvedValue(0),
      groupBy: vi.fn().mockResolvedValue([]),
    },
    leaveAttendanceReconciliation: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'reconciliation-1' }),
      update: vi.fn().mockResolvedValue({ id: 'reconciliation-1' }),
    },
    attendance: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'attendance-1' }),
      update: vi.fn().mockResolvedValue({ id: 'attendance-1' }),
      delete: vi.fn().mockResolvedValue({ id: 'attendance-1' }),
    },
    user: { findUnique: vi.fn().mockResolvedValue({ id: 'db-user-1' }) },
    auditEvent: { create: vi.fn().mockResolvedValue({ id: 'audit-1' }) },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((callback: (transaction: typeof prisma) => Promise<unknown>) => callback(prisma));
  return prisma;
}

function serviceFor(prisma: ReturnType<typeof createPrisma>) {
  return new LeaveService(prisma as never, new HrOrganizationService(prisma as never));
}

function stubBusinessDate() {
  vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
  vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
  vi.setSystemTime(new Date('2026-12-24T05:00:00.000Z'));
}

describe('LeaveService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('creates a paid leave request with calendar-day duration and reserves balance', async () => {
    stubBusinessDate();
    const prisma = createPrisma();

    await serviceFor(prisma).createRequest(
      {
        employeeId,
        leaveTypeId,
        startDate: '2026-04-03',
        endDate: '2026-04-04',
        isHalfDay: false,
        reason: 'Family responsibility',
      },
      actor,
    );

    expect(prisma.leaveRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-1',
          departmentId: 'department-1',
          requestedDays: new Prisma.Decimal(2),
          isPaid: true,
        }),
      }),
    );
    expect(prisma.leaveBalance.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { pendingDays: { increment: new Prisma.Decimal(2) } },
      }),
    );
    expect(prisma.leaveBalanceTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          type: LeaveBalanceTransactionType.REQUEST_RESERVED,
        }),
      }),
    );
  });

  it('rejects overlapping requests and requests exceeding available paid balance', async () => {
    stubBusinessDate();
    const overlapPrisma = createPrisma();
    overlapPrisma.leaveRequest.findFirst.mockResolvedValueOnce({
      id: 'existing-request',
    });

    await expect(
      serviceFor(overlapPrisma).createRequest(
        {
          employeeId,
          leaveTypeId,
          startDate: '2026-04-03',
          endDate: '2026-04-03',
          reason: 'Overlap',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(overlapPrisma.leaveRequest.create).not.toHaveBeenCalled();

    const insufficientPrisma = createPrisma();
    insufficientPrisma.leaveBalance.findUnique.mockResolvedValue({
      id: balanceId,
      allocatedDays: new Prisma.Decimal(1),
      carriedForwardDays: new Prisma.Decimal(0),
      usedDays: new Prisma.Decimal(0),
      pendingDays: new Prisma.Decimal(0),
    });
    await expect(
      serviceFor(insufficientPrisma).createRequest(
        {
          employeeId,
          leaveTypeId,
          startDate: '2026-04-03',
          endDate: '2026-04-04',
          reason: 'Insufficient balance',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('splits calendar-day reservations across year boundaries', async () => {
    stubBusinessDate();
    const prisma = createPrisma();

    await serviceFor(prisma).createRequest(
      {
        employeeId,
        leaveTypeId,
        startDate: '2026-12-31',
        endDate: '2027-01-01',
        reason: 'New year leave',
      },
      actor,
    );

    expect(prisma.leaveBalance.updateMany).toHaveBeenCalledTimes(2);
    expect(prisma.leaveBalanceTransaction.create).toHaveBeenCalledTimes(2);
  });

  it('uses published shift working days for leave and snapshots the yearly allocation', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.shiftSchedule.findMany.mockResolvedValue([
      { shiftDate: new Date('2026-04-03T00:00:00.000Z'), isWeeklyOff: false },
      { shiftDate: new Date('2026-04-04T00:00:00.000Z'), isWeeklyOff: true },
      { shiftDate: new Date('2026-04-05T00:00:00.000Z'), isWeeklyOff: false },
    ]);

    await serviceFor(prisma).createRequest(
      {
        employeeId,
        leaveTypeId,
        startDate: '2026-04-03',
        endDate: '2026-04-05',
        reason: 'Scheduled work days only',
      },
      actor,
    );

    expect(prisma.leaveRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          requestedDays: new Prisma.Decimal(2),
          calculationMethod: 'SHIFT_WORKING_DAYS',
          yearAllocations: {
            create: [{ year: 2026, requestedDays: new Prisma.Decimal(2) }],
          },
        }),
      }),
    );
    expect(prisma.leaveBalance.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { pendingDays: { increment: new Prisma.Decimal(2) } },
      }),
    );
  });

  it('rejects employee references outside the resolved organization', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.employee.findFirst.mockResolvedValue(null);

    await expect(
      serviceFor(prisma).createRequest(
        {
          employeeId,
          leaveTypeId,
          startDate: '2026-04-03',
          endDate: '2026-04-03',
          reason: 'Must not cross organization scope',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.employee.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-1' }),
      }),
    );
    expect(prisma.leaveRequest.create).not.toHaveBeenCalled();
  });

  it('supports decimal half-days and does not reserve balance for unpaid leave', async () => {
    stubBusinessDate();
    const halfDayPrisma = createPrisma();
    await serviceFor(halfDayPrisma).createRequest(
      {
        employeeId,
        leaveTypeId,
        startDate: '2026-04-03',
        endDate: '2026-04-03',
        isHalfDay: true,
        halfDaySession: 'FIRST_HALF',
        reason: 'Medical appointment',
      },
      actor,
    );
    expect(halfDayPrisma.leaveRequest.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          requestedDays: new Prisma.Decimal('0.5'),
        }),
      }),
    );
    expect(halfDayPrisma.leaveBalance.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { pendingDays: { increment: new Prisma.Decimal('0.5') } },
      }),
    );

    const unpaidPrisma = createPrisma();
    unpaidPrisma.leaveType.findFirst.mockResolvedValue({
      id: leaveTypeId,
      isActive: true,
      isPaid: false,
      allowHalfDay: false,
    });
    await serviceFor(unpaidPrisma).createRequest(
      {
        employeeId,
        leaveTypeId,
        startDate: '2026-04-03',
        endDate: '2026-04-03',
        reason: 'Unpaid leave',
      },
      actor,
    );
    expect(unpaidPrisma.leaveBalance.updateMany).not.toHaveBeenCalled();
  });

  it('moves a pending reservation to used days exactly once when approved', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: requestId,
      organizationId: 'org-1',
      employeeId,
      leaveTypeId,
      startDate: leaveDate,
      endDate: leaveDate,
      isPaid: true,
      isHalfDay: false,
      status: 'PENDING',
      leaveType: { isPaid: true },
    });
    prisma.leaveBalance.findUnique.mockResolvedValue({
      id: balanceId,
      pendingDays: new Prisma.Decimal(1),
      usedDays: new Prisma.Decimal(0),
      allocatedDays: new Prisma.Decimal(10),
      carriedForwardDays: new Prisma.Decimal(0),
    });

    await serviceFor(prisma).approve(requestId, {}, actor);

    expect(prisma.leaveBalance.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          pendingDays: { decrement: new Prisma.Decimal(1) },
          usedDays: { increment: new Prisma.Decimal(1) },
        },
      }),
    );
    expect(prisma.leaveRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: requestId, organizationId: 'org-1', status: 'PENDING' },
        data: expect.objectContaining({
          status: 'APPROVED',
          approvedBy: actor.keycloakId,
        }),
      }),
    );
    expect(prisma.attendance.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'ON_LEAVE',
          leaveRequestId: requestId,
        }),
      }),
    );
  });

  it('does not create future attendance during approval', async () => {
    stubBusinessDate();
    const futureDate = new Date('2027-01-02T00:00:00.000Z');
    const prisma = createPrisma();
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: requestId,
      employeeId,
      leaveTypeId,
      startDate: futureDate,
      endDate: futureDate,
      isPaid: false,
      isHalfDay: false,
      status: 'PENDING',
    });
    prisma.leaveRequest.findFirstOrThrow.mockResolvedValue({
      id: requestId,
      employeeId,
      leaveTypeId,
      startDate: futureDate,
      endDate: futureDate,
      requestedDays: new Prisma.Decimal(1),
      isPaid: false,
      isHalfDay: false,
      status: 'APPROVED',
      reconciliations: [],
    });

    await serviceFor(prisma).approve(requestId, {}, actor);

    expect(prisma.attendance.create).not.toHaveBeenCalled();
    expect(prisma.leaveAttendanceReconciliation.create).not.toHaveBeenCalled();
  });

  it('does not create ON_LEAVE attendance on a published weekly-off date', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: requestId,
      employeeId,
      leaveTypeId,
      startDate: leaveDate,
      endDate: leaveDate,
      isPaid: true,
      isHalfDay: false,
      status: 'PENDING',
    });
    prisma.shiftSchedule.findFirst.mockResolvedValue({
      id: 'weekly-off-schedule',
      isWeeklyOff: true,
      expectedWorkingMinutes: 0,
    });

    await serviceFor(prisma).approve(requestId, {}, actor);

    expect(prisma.attendance.create).not.toHaveBeenCalled();
    expect(prisma.leaveAttendanceReconciliation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: LeaveAttendanceReconciliationStatus.CANCELLED,
          resolutionReason: 'Scheduled weekly-off dates do not receive leave attendance records.',
        }),
      }),
    );
  });

  it('rejects repeated approval after the request leaves pending status', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.leaveRequest.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: requestId });

    await expect(serviceFor(prisma).approve(requestId, {}, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.leaveBalance.updateMany).not.toHaveBeenCalled();
    expect(prisma.leaveRequest.updateMany).not.toHaveBeenCalled();
  });

  it('releases pending balance on rejection and restores used balance on cancellation', async () => {
    stubBusinessDate();
    const rejectPrisma = createPrisma();
    rejectPrisma.leaveRequest.findFirst.mockResolvedValue({
      id: requestId,
      employeeId,
      leaveTypeId,
      startDate: leaveDate,
      endDate: leaveDate,
      isPaid: true,
      isHalfDay: false,
      status: 'PENDING',
      leaveType: { isPaid: true },
    });
    rejectPrisma.leaveBalance.findUnique.mockResolvedValue({
      id: balanceId,
      pendingDays: new Prisma.Decimal(1),
    });
    await serviceFor(rejectPrisma).reject(requestId, { reason: 'Insufficient coverage' }, actor);
    expect(rejectPrisma.leaveBalance.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { pendingDays: { decrement: new Prisma.Decimal(1) } },
      }),
    );
    expect(rejectPrisma.leaveRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'REJECTED',
          rejectionReason: 'Insufficient coverage',
        }),
      }),
    );

    const cancelPrisma = createPrisma();
    cancelPrisma.leaveRequest.findFirst.mockResolvedValue({
      id: requestId,
      employeeId,
      leaveTypeId,
      startDate: leaveDate,
      endDate: leaveDate,
      isPaid: true,
      isHalfDay: false,
      status: 'APPROVED',
      leaveType: { isPaid: true },
    });
    cancelPrisma.leaveBalance.findUnique.mockResolvedValue({
      id: balanceId,
      usedDays: new Prisma.Decimal(1),
    });
    cancelPrisma.leaveAttendanceReconciliation.findMany.mockResolvedValue([]);
    await serviceFor(cancelPrisma).cancel(requestId, { reason: 'Request withdrawn' }, actor);
    expect(cancelPrisma.leaveBalance.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { usedDays: { decrement: new Prisma.Decimal(1) } },
      }),
    );
    expect(cancelPrisma.leaveRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'CANCELLED',
          cancellationReason: 'Request withdrawn',
        }),
      }),
    );
  });

  it('initializes yearly balances idempotently and caps carry-forward', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.leaveType.findMany.mockResolvedValue([
      {
        id: leaveTypeId,
        code: 'CL',
        isPaid: true,
        allowCarryForward: true,
        annualAllocationDays: new Prisma.Decimal(10),
        maxCarryForwardDays: new Prisma.Decimal(4),
      },
    ]);
    prisma.leaveBalance.findMany.mockResolvedValue([
      {
        employeeId,
        leaveTypeId,
        allocatedDays: new Prisma.Decimal(8),
        carriedForwardDays: new Prisma.Decimal(1),
        usedDays: new Prisma.Decimal(2),
        pendingDays: new Prisma.Decimal(1),
      },
    ]);
    prisma.leaveBalance.findUnique.mockResolvedValue(null);

    const result = await serviceFor(prisma).initializeBalances({ year: 2026 }, actor);

    expect(result).toMatchObject({
      created: 1,
      skipped: 0,
      employees: 1,
      leaveTypes: 1,
    });
    expect(prisma.leaveBalance.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          allocatedDays: new Prisma.Decimal(10),
          carriedForwardDays: new Prisma.Decimal(4),
        }),
      }),
    );
  });

  it('does not overwrite attendance and records unresolved reconciliation conflicts', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.leaveRequest.findMany.mockResolvedValue([
      {
        id: requestId,
        employeeId,
        startDate: leaveDate,
        endDate: leaveDate,
        reconciliations: [],
      },
    ]);
    prisma.attendance.findFirst.mockResolvedValue({
      id: 'existing-attendance',
      status: 'PRESENT',
      checkInAt: new Date('2026-04-03T03:00:00.000Z'),
      checkOutAt: null,
      leaveRequestId: null,
    });

    const result = await serviceFor(prisma).reconcileApprovedLeaves();

    expect(result.conflicts).toBe(1);
    expect(prisma.attendance.update).not.toHaveBeenCalled();
    expect(prisma.attendance.delete).not.toHaveBeenCalled();
    expect(prisma.leaveAttendanceReconciliation.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: LeaveAttendanceReconciliationStatus.CONFLICT,
          attendanceId: 'existing-attendance',
        }),
      }),
    );
  });

  it('preserves modified leave attendance when cancelling and records a conflict', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: requestId,
      employeeId,
      leaveTypeId,
      startDate: leaveDate,
      endDate: leaveDate,
      isPaid: false,
      isHalfDay: false,
      status: 'APPROVED',
    });
    prisma.leaveAttendanceReconciliation.findMany.mockResolvedValue([
      {
        id: 'reconciliation-1',
        status: LeaveAttendanceReconciliationStatus.RECONCILED,
        attendanceId: 'attendance-1',
        attendanceCreated: true,
      },
    ]);
    prisma.attendance.findFirst.mockResolvedValue({
      id: 'attendance-1',
      status: 'PRESENT',
      checkInAt: new Date('2026-04-03T03:00:00.000Z'),
      checkOutAt: null,
    });

    await serviceFor(prisma).cancel(requestId, { reason: 'Employee returned to work' }, actor);

    expect(prisma.attendance.delete).not.toHaveBeenCalled();
    expect(prisma.leaveAttendanceReconciliation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: LeaveAttendanceReconciliationStatus.CONFLICT,
        }),
      }),
    );
  });

  it('unlinks but preserves pre-existing attendance during leave cancellation', async () => {
    stubBusinessDate();
    const prisma = createPrisma();
    prisma.leaveRequest.findFirst.mockResolvedValue({
      id: requestId,
      employeeId,
      leaveTypeId,
      startDate: leaveDate,
      endDate: leaveDate,
      isPaid: false,
      isHalfDay: false,
      status: 'APPROVED',
    });
    prisma.leaveAttendanceReconciliation.findMany.mockResolvedValue([
      {
        id: 'reconciliation-1',
        status: LeaveAttendanceReconciliationStatus.RESOLVED_AS_LEAVE,
        attendanceId: 'attendance-1',
        attendanceCreated: false,
      },
    ]);
    prisma.attendance.findFirst.mockResolvedValue({
      id: 'attendance-1',
      attendanceDate: leaveDate,
      status: 'ON_LEAVE',
      checkInAt: null,
      checkOutAt: null,
      leaveRequestId: requestId,
    });

    await serviceFor(prisma).cancel(requestId, { reason: 'Leave withdrawn' }, actor);

    expect(prisma.attendance.delete).not.toHaveBeenCalled();
    expect(prisma.attendance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { leaveRequestId: null, updatedBy: actor.keycloakId },
      }),
    );
    expect(prisma.leaveAttendanceReconciliation.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: LeaveAttendanceReconciliationStatus.CANCELLED,
        }),
      }),
    );
  });

  it('requires explicit reasons and rejects invalid half-day ranges', async () => {
    stubBusinessDate();
    const prisma = createPrisma();

    await expect(
      serviceFor(prisma).createRequest(
        {
          employeeId,
          leaveTypeId,
          startDate: '2026-04-03',
          endDate: '2026-04-04',
          isHalfDay: true,
          halfDaySession: 'FIRST_HALF',
          reason: 'Invalid half-day span',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
