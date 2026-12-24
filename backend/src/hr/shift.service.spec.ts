import { afterEach, describe, expect, it, vi } from "vitest";
import { BadRequestException } from "@nestjs/common";
import { HrOrganizationService } from "./hr-organization.service.js";
import { ShiftService } from "./shift.service.js";
import type { AuthenticatedIdentity } from "../auth/keycloak-jwt.strategy.js";

const employeeId = "10000000-0000-4000-8000-000000000001";
const shiftId = "20000000-0000-4000-8000-000000000001";
const assignmentId = "30000000-0000-4000-8000-000000000001";
const actor = {
  keycloakId: "keycloak-user-1",
  roles: ["HR"],
} as AuthenticatedIdentity;

function createPrisma() {
  const prisma = {
    organization: {
      findUnique: vi.fn().mockResolvedValue({ id: "org-1" }),
      findMany: vi.fn().mockResolvedValue([{ id: "org-1" }]),
    },
    shift: {
      findFirst: vi
        .fn()
        .mockResolvedValue({ id: shiftId, isLatest: true, isActive: true }),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: shiftId, version: 1 }),
      update: vi.fn().mockResolvedValue({ id: shiftId }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      count: vi.fn().mockResolvedValue(0),
    },
    employee: {
      findFirst: vi
        .fn()
        .mockResolvedValue({ id: employeeId, departmentId: "department-1" }),
      findMany: vi.fn().mockResolvedValue([{ id: employeeId }]),
      count: vi.fn().mockResolvedValue(0),
    },
    shiftAssignment: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      findFirstOrThrow: vi.fn().mockResolvedValue({ id: assignmentId }),
      create: vi.fn().mockResolvedValue({
        id: assignmentId,
        employeeId,
        departmentId: "department-1",
        shiftId,
        startDate: new Date("2026-04-03T00:00:00.000Z"),
        endDate: new Date("2026-04-05T00:00:00.000Z"),
        workingDays: [1, 2, 3, 4, 5, 6],
        weeklyOffDays: [0],
      }),
      update: vi.fn().mockResolvedValue({ id: assignmentId }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      count: vi.fn().mockResolvedValue(0),
    },
    shiftSchedule: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      createMany: vi.fn().mockResolvedValue({ count: 3 }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    leaveRequest: { findMany: vi.fn().mockResolvedValue([]) },
    user: { findUnique: vi.fn().mockResolvedValue({ id: "db-user-1" }) },
    auditEvent: { create: vi.fn().mockResolvedValue({ id: "audit-1" }) },
    $transaction: vi.fn(),
  };
  prisma.$transaction.mockImplementation(
    (callback: (transaction: typeof prisma) => Promise<unknown>) =>
      callback(prisma),
  );
  return prisma;
}

function serviceFor(prisma: ReturnType<typeof createPrisma>) {
  return new ShiftService(
    prisma as never,
    new HrOrganizationService(prisma as never),
  );
}

describe("ShiftService", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects time configuration whose overnight flag does not match local start/end order", async () => {
    vi.stubEnv("HR_ORGANIZATION_ID", "org-1");
    const prisma = createPrisma();

    await expect(
      serviceFor(prisma).createShift(
        {
          name: "Night ward",
          code: "NIGHT",
          period: "NIGHT",
          startTime: "20:00",
          endTime: "06:00",
          breakMinutes: 30,
          expectedWorkingMinutes: 570,
          lateGraceMinutes: 10,
          earlyDepartureGraceMinutes: 5,
          minimumHalfDayMinutes: 240,
          isOvernight: false,
          color: "#18a7ae",
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.shift.create).not.toHaveBeenCalled();
  });

  it("creates tenant-scoped draft assignments and snapshots each calendar date", async () => {
    vi.stubEnv("HR_ORGANIZATION_ID", "org-1");
    const prisma = createPrisma();

    await serviceFor(prisma).createAssignment(
      {
        employeeId,
        shiftId,
        startDate: "2026-04-03",
        endDate: "2026-04-05",
        workingDays: [1, 2, 3, 4, 5, 6],
        weeklyOffDays: [0],
        remarks: "Coverage plan",
      },
      actor,
    );

    expect(prisma.employee.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: employeeId,
          organizationId: "org-1",
        }),
      }),
    );
    expect(prisma.shiftAssignment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: "org-1",
          employeeId,
          shiftId,
          status: "DRAFT",
        }),
      }),
    );
    expect(prisma.shiftSchedule.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({
            shiftDate: new Date("2026-04-03T00:00:00.000Z"),
            status: "DRAFT",
          }),
          expect.objectContaining({
            shiftDate: new Date("2026-04-05T00:00:00.000Z"),
            status: "DRAFT",
          }),
        ]),
      }),
    );
  });

  it("validates a disjoint full-week working and weekly-off pattern", async () => {
    vi.stubEnv("HR_ORGANIZATION_ID", "org-1");
    const prisma = createPrisma();

    await expect(
      serviceFor(prisma).createAssignment(
        {
          employeeId,
          shiftId,
          startDate: "2026-04-03",
          endDate: "2026-04-05",
          workingDays: [1, 2, 3, 4, 5, 6],
          weeklyOffDays: [6],
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.shiftAssignment.create).not.toHaveBeenCalled();
  });
});
