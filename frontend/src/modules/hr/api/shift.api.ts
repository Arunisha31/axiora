import type {
  ShiftAssignment,
  ShiftAssignmentInput,
  ShiftHistory,
  ShiftOverview,
  ShiftRoster,
  ShiftRotation,
  ShiftRotationPreview,
  ShiftTemplate,
  ShiftTemplateInput,
} from "../types/shift.types";

const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000/api";

export class ShiftApiError extends Error {
  readonly details?: unknown;

  constructor(message: string, details?: unknown) {
    super(message);
    this.name = "ShiftApiError";
    this.details = details;
  }
}

async function request<T>(
  token: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    if (response.status === 401)
      throw new Error("Your session is no longer valid.");
    if (response.status === 403)
      throw new Error("You do not have permission to manage shifts.");
    const body = (await response.json()) as {
      message?: string | string[];
      conflicts?: unknown[];
    };
    const message = Array.isArray(body.message)
      ? body.message.join(" ")
      : body.message;
    throw new ShiftApiError(
      message || `Shift request failed (${response.status}).`,
      body.conflicts,
    );
  }
  return response.json() as Promise<T>;
}

function queryString(query: object): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return params.toString();
}

function send<T>(
  token: string,
  path: string,
  method: "POST" | "PATCH",
  body: unknown,
): Promise<T> {
  return request(token, path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function getShiftOverview(token: string): Promise<ShiftOverview> {
  return request(token, "/hr/shifts/overview");
}

export function getShiftTemplates(
  token: string,
  includeInactive = false,
): Promise<ShiftTemplate[]> {
  return request(token, `/hr/shifts?${queryString({ includeInactive })}`);
}

export function createShiftTemplate(
  token: string,
  input: ShiftTemplateInput,
): Promise<ShiftTemplate> {
  return send(token, "/hr/shifts", "POST", input);
}

export function updateShiftTemplate(
  token: string,
  id: string,
  input: Partial<ShiftTemplateInput>,
): Promise<ShiftTemplate> {
  return send(token, `/hr/shifts/${encodeURIComponent(id)}`, "PATCH", input);
}

export function setShiftTemplateStatus(
  token: string,
  id: string,
  isActive: boolean,
): Promise<ShiftTemplate> {
  return send(token, `/hr/shifts/${encodeURIComponent(id)}/status`, "PATCH", {
    isActive,
  });
}

export function getShiftAssignments(
  token: string,
  query: {
    fromDate: string;
    toDate: string;
    includeDraft?: boolean;
    page?: number;
    pageSize?: number;
  },
): Promise<{ data: ShiftAssignment[]; pagination: ShiftRoster["pagination"] }> {
  return request(token, `/hr/shifts/assignments?${queryString(query)}`);
}

export function getShiftRoster(
  token: string,
  query: {
    fromDate: string;
    toDate: string;
    departmentId?: string;
    employeeId?: string;
    search?: string;
    includeDraft?: boolean;
    page?: number;
    pageSize?: number;
  },
): Promise<ShiftRoster> {
  return request(token, `/hr/shifts/roster?${queryString(query)}`);
}

export function createShiftAssignment(
  token: string,
  input: ShiftAssignmentInput,
): Promise<ShiftAssignment> {
  return send(token, "/hr/shifts/assignments", "POST", input);
}

export function createBulkShiftAssignments(
  token: string,
  input: Omit<ShiftAssignmentInput, "employeeId"> & { employeeIds: string[] },
): Promise<{
  created: number;
  assignments: Array<{ assignmentId: string; employeeId: string }>;
}> {
  return send(token, "/hr/shifts/assignments/bulk", "POST", input);
}

export function updateShiftAssignment(
  token: string,
  id: string,
  input: {
    cancel?: boolean;
    shiftId?: string;
    startDate?: string;
    endDate?: string;
    workingDays?: number[];
    weeklyOffDays?: number[];
    remarks?: string;
    changeReason?: string;
  },
): Promise<ShiftAssignment | { id: string; status: string }> {
  return send(
    token,
    `/hr/shifts/assignments/${encodeURIComponent(id)}`,
    "PATCH",
    input,
  );
}

export function publishShiftRoster(
  token: string,
  assignmentIds: string[],
  leaveConflictResolutions: Array<{
    employeeId: string;
    shiftDate: string;
    reason: string;
  }> = [],
): Promise<{
  published: number;
  leaveWarnings: unknown[];
  schedules: unknown[];
}> {
  return send(token, "/hr/shifts/roster/publish", "POST", {
    assignmentIds,
    leaveConflictResolutions,
  });
}

export function getShiftRotations(token: string): Promise<ShiftRotation[]> {
  return request(token, "/hr/shifts/rotations");
}

export function createShiftRotation(
  token: string,
  input: {
    name: string;
    startDate: string;
    endDate: string;
    employeeIds: string[];
    workingDays: number[];
    weeklyOffDays: number[];
    patterns: Array<{ shiftId: string; durationDays: number }>;
  },
): Promise<ShiftRotation> {
  return send(token, "/hr/shifts/rotations", "POST", input);
}

export function previewShiftRotation(
  token: string,
  rotationId: string,
): Promise<ShiftRotationPreview> {
  return request(
    token,
    `/hr/shifts/rotations/preview?${queryString({ rotationId })}`,
  );
}

export function generateShiftRotation(
  token: string,
  rotationId: string,
): Promise<{ rotationId: string; assignmentIds: string[]; generated: number }> {
  return send(
    token,
    `/hr/shifts/rotations/${encodeURIComponent(rotationId)}/generate`,
    "POST",
    {},
  );
}

export function getEmployeeShiftHistory(
  token: string,
  employeeId: string,
  year?: number,
): Promise<ShiftHistory> {
  return request(
    token,
    `/hr/employees/${encodeURIComponent(employeeId)}/shifts?${queryString({ year })}`,
  );
}
