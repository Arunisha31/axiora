import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createBulkShiftAssignments,
  getShiftRoster,
  publishShiftRoster,
  ShiftApiError,
} from "./shift.api";

describe("shift API", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the bearer token for roster queries without an organization-selection header", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        employees: [],
        dates: [],
        pagination: { page: 1, pageSize: 50, total: 0, totalPages: 0 },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getShiftRoster("access-token", {
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      departmentId: "department-id",
      page: 1,
      pageSize: 50,
    });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new URL(url).pathname).toContain("/hr/shifts/roster");
    expect(new URL(url).searchParams.get("departmentId")).toBe("department-id");
    expect(options.headers).toEqual({ Authorization: "Bearer access-token" });
  });

  it("submits selected bulk employees and their days in one request", async () => {
    const input = {
      shiftId: "shift-id",
      startDate: "2026-12-01",
      endDate: "2026-12-07",
      workingDays: [1, 2, 3, 4, 5, 6],
      weeklyOffDays: [0],
      employeeIds: ["employee-1", "employee-2"],
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ created: 2, assignments: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await createBulkShiftAssignments("access-token", input);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new URL(url).pathname).toContain("/hr/shifts/assignments/bulk");
    expect(options.method).toBe("POST");
    expect(JSON.parse(String(options.body))).toEqual(input);
  });

  it("preserves structured leave-conflict details so HR can provide explicit resolution reasons", async () => {
    const conflict = {
      employeeId: "employee-1",
      date: "2026-12-04",
      reason: "Approved full-day leave.",
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        message: "Approved leave conflicts require explicit resolution.",
        conflicts: [conflict],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      publishShiftRoster("access-token", ["assignment-1"]),
    ).rejects.toMatchObject({
      name: "ShiftApiError",
      details: [conflict],
    } satisfies Partial<ShiftApiError>);
  });
});
