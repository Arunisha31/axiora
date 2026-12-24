import { afterEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { HrOrganizationService } from './hr-organization.service.js';
import { AttendanceService } from './attendance.service.js';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';

const employeeId = '10000000-0000-4000-8000-000000000001';
const attendanceId = '20000000-0000-4000-8000-000000000001';
const actor = {
  keycloakId: 'keycloak-user-1',
  roles: ['HR'],
} as AuthenticatedIdentity;

function createPrisma() {
  const prisma = {
    organization: {
      findUnique: vi.fn().mockResolvedValue({ id: 'org-1' }),
      findMany: vi.fn().mockResolvedValue([{ id: 'org-1' }]),
    },
    employee: {
      findFirst: vi.fn().mockResolvedValue({ id: employeeId }),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      groupBy: vi.fn().mockResolvedValue([]),
    },
    department: { findMany: vi.fn().mockResolvedValue([]) },
    shiftSchedule: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
    },
    attendance: {
      create: vi.fn().mockResolvedValue({ id: attendanceId }),
      createMany: vi.fn().mockResolvedValue({ count: 2 }),
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      groupBy: vi.fn().mockResolvedValue([]),
      aggregate: vi.fn().mockResolvedValue({ _avg: { workingMinutes: null } }),
      update: vi.fn().mockResolvedValue({ id: attendanceId }),
    },
    user: { findUnique: vi.fn().mockResolvedValue({ id: 'db-user-1' }) },
    auditEvent: { create: vi.fn().mockResolvedValue({ id: 'audit-1' }) },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation((callback: (transaction: typeof prisma) => Promise<unknown>) => callback(prisma));
  return prisma;
}

function serviceFor(prisma: ReturnType<typeof createPrisma>) {
  return new AttendanceService(prisma as never, new HrOrganizationService(prisma as never));
}

describe('AttendanceService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('creates tenant-scoped attendance and calculates local overnight working time', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();

    await serviceFor(prisma).create(
      {
        employeeId,
        attendanceDate: '2026-12-24',
        status: 'PRESENT',
        checkInTime: '20:00',
        checkOutTime: '06:00',
      },
      actor,
    );

    expect(prisma.employee.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: employeeId,
          organizationId: 'org-1',
        }),
      }),
    );
    expect(prisma.attendance.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-1',
          checkInAt: new Date('2026-12-24T14:30:00.000Z'),
          checkOutAt: new Date('2026-12-25T00:30:00.000Z'),
          workingMinutes: 600,
          createdBy: actor.keycloakId,
        }),
      }),
    );
  });

  it('rejects duplicate attendance and invalid time ranges', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const duplicatePrisma = createPrisma();
    duplicatePrisma.attendance.create.mockRejectedValue({ code: 'P2002' });

    await expect(
      serviceFor(duplicatePrisma).create(
        {
          employeeId,
          attendanceDate: '2026-12-24',
          status: 'PRESENT',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    await expect(
      serviceFor(createPrisma()).create(
        {
          employeeId,
          attendanceDate: '2026-12-24',
          status: 'PRESENT',
          checkOutTime: '18:00',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects employees that are outside the configured organization or employment period', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();
    prisma.employee.findFirst.mockResolvedValue(null);

    await expect(
      serviceFor(prisma).create(
        {
          employeeId,
          attendanceDate: '2026-12-24',
          status: 'PRESENT',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.attendance.create).not.toHaveBeenCalled();
  });

  it('scopes derived not-marked roster queries to the configured organization', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();

    await serviceFor(prisma).list({
      date: '2026-12-24',
      status: 'NOT_MARKED',
      page: 1,
      pageSize: 10,
    });

    expect(prisma.employee.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-1',
          attendance: {
            none: expect.objectContaining({ organizationId: 'org-1' }),
          },
        }),
      }),
    );
  });

  it('prevents a second check-in while an overnight attendance is still open', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();
    prisma.attendance.findFirst.mockResolvedValue({ id: attendanceId });

    await expect(serviceFor(prisma).checkIn({ employeeId }, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.attendance.create).not.toHaveBeenCalled();
    expect(prisma.attendance.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-1',
          OR: expect.arrayContaining([expect.objectContaining({ checkOutAt: null })]),
        }),
      }),
    );
  });

  it('associates check-in with a published overnight roster and applies the configured grace period', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-24T18:30:00.000Z'));
    const prisma = createPrisma();
    prisma.shiftSchedule.findMany.mockResolvedValue([
      {
        id: 'schedule-1',
        shiftDate: new Date('2026-12-24T00:00:00.000Z'),
        startTime: '20:00',
        endTime: '06:00',
        isOvernight: true,
        isWeeklyOff: false,
        breakMinutes: 30,
        expectedWorkingMinutes: 480,
        lateGraceMinutes: 10,
        earlyDepartureGraceMinutes: 5,
        minimumHalfDayMinutes: 240,
      },
    ]);

    await serviceFor(prisma).checkIn({ employeeId }, actor);

    expect(prisma.attendance.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          attendanceDate: new Date('2026-12-24T00:00:00.000Z'),
          shiftScheduleId: 'schedule-1',
          expectedWorkingMinutes: 480,
          lateMinutes: 240,
          status: 'LATE',
        }),
      }),
    );
  });

  it('checks out overnight shifts and records working duration', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();
    const openRecord = {
      id: attendanceId,
      attendanceDate: new Date('2026-12-24T00:00:00.000Z'),
      checkInAt: new Date('2026-12-24T14:30:00.000Z'),
      checkOutAt: null,
      workingMinutes: null,
      status: 'PRESENT',
      remarks: null,
    };
    prisma.attendance.findFirst.mockResolvedValue(openRecord);
    prisma.attendance.update.mockResolvedValue({
      ...openRecord,
      checkOutAt: new Date('2026-12-25T01:00:00.000Z'),
      workingMinutes: 630,
    });

    await serviceFor(prisma).checkOut({ employeeId }, actor);

    expect(prisma.attendance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          checkOutAt: new Date('2026-12-25T01:00:00.000Z'),
          workingMinutes: 630,
        }),
      }),
    );
    expect(prisma.auditEvent.create).toHaveBeenCalled();
  });

  it('calculates early departure from the published overnight shift snapshot', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T00:00:00.000Z'));
    const prisma = createPrisma();
    const openRecord = {
      id: attendanceId,
      attendanceDate: new Date('2026-12-24T00:00:00.000Z'),
      checkInAt: new Date('2026-12-24T14:30:00.000Z'),
      checkOutAt: null,
      workingMinutes: null,
      status: 'PRESENT',
      remarks: null,
      shiftScheduleId: 'schedule-1',
      manuallyCorrected: false,
    };
    prisma.attendance.findFirst.mockResolvedValue(openRecord);
    prisma.shiftSchedule.findFirst.mockResolvedValue({
      id: 'schedule-1',
      shiftDate: openRecord.attendanceDate,
      startTime: '20:00',
      endTime: '06:00',
      isOvernight: true,
      isWeeklyOff: false,
      breakMinutes: 30,
      expectedWorkingMinutes: 480,
      lateGraceMinutes: 10,
      earlyDepartureGraceMinutes: 5,
      minimumHalfDayMinutes: 240,
    });
    prisma.attendance.update.mockResolvedValue({
      ...openRecord,
      checkOutAt: new Date('2026-12-25T00:00:00.000Z'),
      workingMinutes: 540,
      earlyDepartureMinutes: 30,
      expectedWorkingMinutes: 480,
    });

    await serviceFor(prisma).checkOut({ employeeId }, actor);

    expect(prisma.attendance.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          shiftScheduleId: 'schedule-1',
          workingMinutes: 540,
          earlyDepartureMinutes: 30,
          expectedWorkingMinutes: 480,
        }),
      }),
    );
  });

  it('writes a reasoned audit event for a correction', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();
    const existing = {
      id: attendanceId,
      attendanceDate: new Date('2026-12-24T00:00:00.000Z'),
      checkInAt: null,
      checkOutAt: null,
      workingMinutes: null,
      status: 'ABSENT',
      remarks: 'Old value',
      createdBy: actor.keycloakId,
      updatedBy: actor.keycloakId,
      organizationId: 'org-1',
      employeeId,
      createdAt: new Date('2026-12-24T00:00:00.000Z'),
      updatedAt: new Date('2026-12-24T00:00:00.000Z'),
    };
    prisma.attendance.findFirst.mockResolvedValue(existing);
    prisma.attendance.update.mockResolvedValue({
      ...existing,
      status: 'PRESENT',
      remarks: 'Corrected',
    });

    await serviceFor(prisma).update(
      attendanceId,
      {
        attendanceDate: '2026-12-24',
        status: 'PRESENT',
        checkInTime: null,
        checkOutTime: null,
        remarks: 'Corrected',
        reason: 'Supervisor approved the correction',
      },
      actor,
    );

    expect(prisma.auditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'attendance.corrected',
          metadata: expect.objectContaining({
            reason: 'Supervisor approved the correction',
          }),
        }),
      }),
    );
  });

  it('bulk marks eligible employees together and never overwrites an existing record', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const input = {
      attendanceDate: '2026-12-24',
      employeeIds: [employeeId, '10000000-0000-4000-8000-000000000002'],
      status: 'PRESENT' as const,
    };
    const prisma = createPrisma();
    prisma.employee.findMany.mockResolvedValue(input.employeeIds.map((id) => ({ id })));

    await expect(serviceFor(prisma).bulk(input, actor)).resolves.toEqual({
      created: 2,
      attendanceDate: input.attendanceDate,
    });
    expect(prisma.attendance.createMany).toHaveBeenCalled();

    prisma.attendance.count.mockResolvedValue(1);
    await expect(serviceFor(prisma).bulk(input, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.attendance.createMany).toHaveBeenCalledTimes(1);
  });

  it('derives monthly unmarked days without treating them as absent and weights half-days', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();
    prisma.employee.findFirst.mockResolvedValue({
      id: employeeId,
      employeeCode: 'AX-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      employmentStatus: 'ACTIVE',
      joiningDate: new Date('2020-01-01T00:00:00.000Z'),
      department: { id: 'department-1', code: 'CARD', name: 'Cardiology' },
    });
    prisma.attendance.findMany.mockResolvedValue(
      ['WEEK_OFF', 'ON_LEAVE', 'PRESENT', 'HALF_DAY', 'LATE'].map((status, index) => ({
        id: `record-${index}`,
        organizationId: 'org-1',
        employeeId,
        attendanceDate: new Date(`2026-12-0${index + 1}T00:00:00.000Z`),
        checkInAt: null,
        checkOutAt: null,
        workingMinutes: null,
        status,
        remarks: null,
        createdBy: actor.keycloakId,
        updatedBy: actor.keycloakId,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
        updatedAt: new Date('2026-12-01T00:00:00.000Z'),
      })),
    );

    const result = await serviceFor(prisma).employeeSummary(employeeId, {
      month: 12,
      year: 2026,
    });

    expect(result.statistics.notMarked).toBe(20);
    expect(result.statistics.absent).toBe(0);
    expect(result.statistics.eligibleWorkingDays).toBe(23);
    expect(result.statistics.attendancePercentage).toBe(10.87);
    expect(result.days.find((day) => day.date === '2026-12-06')?.status).toBe('NOT_MARKED');
    expect(result.days.find((day) => day.date === '2026-12-02')?.workingDay).toBe(false);
  });

  it('excludes marked leave and week-off days and weights half-days in overview percentages', async () => {
    vi.stubEnv('HR_ORGANIZATION_ID', 'org-1');
    vi.stubEnv('ATTENDANCE_TIME_ZONE', 'Asia/Kolkata');
    vi.setSystemTime(new Date('2026-12-25T01:00:00.000Z'));
    const prisma = createPrisma();
    const statuses = ['PRESENT', 'HALF_DAY', 'ON_LEAVE', 'WEEK_OFF'];
    prisma.employee.count.mockResolvedValue(5);
    prisma.employee.groupBy.mockResolvedValue([{ departmentId: 'department-1', _count: { _all: 5 } }]);
    prisma.attendance.groupBy.mockResolvedValue(
      statuses.map((status) => ({
        status,
        _count: { _all: 1 },
      })),
    );
    prisma.attendance.findMany
      .mockResolvedValueOnce(
        statuses.map((status) => ({
          status,
          employee: { departmentId: 'department-1' },
        })),
      )
      .mockResolvedValueOnce([]);
    prisma.department.findMany.mockResolvedValue([{ id: 'department-1', name: 'Cardiology' }]);

    const result = await serviceFor(prisma).overview({ date: '2026-12-24' });

    expect(result.statistics.notMarked).toBe(1);
    expect(result.statistics.workingEligibleEmployees).toBe(3);
    expect(result.statistics.attendancePercentage).toBe(50);
    expect(result.departmentDistribution[0]).toMatchObject({
      eligibleEmployees: 3,
      onLeave: 1,
      attendancePercentage: 50,
    });
  });
});
