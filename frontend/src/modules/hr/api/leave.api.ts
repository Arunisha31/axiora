import type {
  LeaveBalanceResult,
  LeaveBalanceAdjustment,
  LeaveCalendar,
  LeaveBalance,
  LeaveOverview,
  LeaveQuery,
  LeaveRequestInput,
  LeaveRequest,
  LeaveType,
  LeaveTypeInput,
  PageResult,
} from '../types/leave.types';

const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('Your session is no longer valid.');
    if (response.status === 403) throw new Error('You do not have permission to manage leave.');
    const body = await response.json() as { message?: string | string[] };
    const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
    throw new Error(message || `Leave request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

function queryString(query: object): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  return params.toString();
}

function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

export const getLeaveOverview = (token: string) => request<LeaveOverview>(token, '/hr/leaves/overview');
export const getLeaves = (token: string, query: LeaveQuery) =>
  request<PageResult<LeaveRequest>>(token, `/hr/leaves?${queryString(query)}`);
export const getLeave = (token: string, id: string) =>
  request<LeaveRequest>(token, `/hr/leaves/${encodeURIComponent(id)}`);
export const createLeave = (token: string, input: LeaveRequestInput) =>
  request<LeaveRequest>(token, '/hr/leaves', jsonBody('POST', input));
export const approveLeave = (token: string, id: string, remarks?: string) =>
  request<LeaveRequest>(token, `/hr/leaves/${encodeURIComponent(id)}/approve`, jsonBody('PATCH', { remarks }));
export const rejectLeave = (token: string, id: string, reason: string) =>
  request<LeaveRequest>(token, `/hr/leaves/${encodeURIComponent(id)}/reject`, jsonBody('PATCH', { reason }));
export const cancelLeave = (token: string, id: string, reason: string) =>
  request<LeaveRequest>(token, `/hr/leaves/${encodeURIComponent(id)}/cancel`, jsonBody('PATCH', { reason }));
export const getLeaveCalendar = (token: string, query: object) =>
  request<LeaveCalendar>(token, `/hr/leaves/calendar?${queryString(query)}`);
export const getLeaveTypes = (token: string, includeInactive = false) =>
  request<LeaveType[]>(token, `/hr/leave-types?${queryString({ includeInactive })}`);
export const createLeaveType = (token: string, input: LeaveTypeInput) =>
  request<LeaveType>(token, '/hr/leave-types', jsonBody('POST', input));
export const updateLeaveType = (token: string, id: string, input: Partial<LeaveTypeInput>) =>
  request<LeaveType>(token, `/hr/leave-types/${encodeURIComponent(id)}`, jsonBody('PATCH', input));
export const setLeaveTypeActive = (token: string, id: string, isActive: boolean) =>
  request<LeaveType>(token, `/hr/leave-types/${encodeURIComponent(id)}/status`, jsonBody('PATCH', { isActive }));
export const getLeaveBalances = (token: string, query: object) =>
  request<LeaveBalanceResult>(token, `/hr/leave-balances?${queryString(query)}`);
export const initializeLeaveBalances = (token: string, year: number, employeeIds?: string[]) =>
  request<{ year: number; created: number; skipped: number; employees: number; leaveTypes: number }>(
    token, '/hr/leave-balances/initialize', jsonBody('POST', { year, ...(employeeIds ? { employeeIds } : {}) }),
  );
export const adjustLeaveBalance = (token: string, input: LeaveBalanceAdjustment) =>
  request(token, '/hr/leave-balances/adjust', jsonBody('POST', input));
export const getEmployeeLeaveHistory = (token: string, employeeId: string, query: LeaveQuery) =>
  request<{ employee: LeaveRequest['employee']; balances: LeaveBalance[]; requests: LeaveRequest[]; pagination: PageResult<LeaveRequest>['pagination'] }>(
    token, `/hr/employees/${encodeURIComponent(employeeId)}/leaves?${queryString(query)}`,
  );
export const getEmployeeLeaveBalances = (token: string, employeeId: string, year?: number) =>
  request<{ employee: LeaveRequest['employee']; year: number; balances: LeaveBalance[] }>(
    token, `/hr/employees/${encodeURIComponent(employeeId)}/leave-balances?${queryString({ year })}`,
  );
export const resolveLeaveAttendanceConflict = (token: string, id: string, date: string, input: object) =>
  request<LeaveRequest>(
    token,
    `/hr/leaves/${encodeURIComponent(id)}/attendance-conflicts/${encodeURIComponent(date)}/resolve`,
    jsonBody('PATCH', input),
  );
