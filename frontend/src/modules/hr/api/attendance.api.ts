import type { EmployeeAttendanceSummary } from '../types/attendance.types';
import type {
  AttendanceInput,
  AttendanceListQuery,
  AttendanceListResponse,
  AttendanceOverview,
  AttendanceRecord,
  BulkAttendanceInput,
} from '../types/attendance.types';
import type { EmployeeListQuery, EmployeeListResponse } from '../types/employee.types';

const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('Your session is no longer valid.');
    if (response.status === 403) throw new Error('You do not have permission to manage attendance.');
    const body = await response.json() as { message?: string | string[] };
    const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
    throw new Error(message || `Attendance request failed (${response.status}).`);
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

export function getAttendanceOverview(token: string, date?: string): Promise<AttendanceOverview> {
  const query = date ? `?${queryString({ date })}` : '';
  return request(token, `/hr/attendance/overview${query}`);
}

export function getAttendance(token: string, query: AttendanceListQuery): Promise<AttendanceListResponse> {
  return request(token, `/hr/attendance?${queryString(query)}`);
}

export function getAttendanceRecord(token: string, id: string): Promise<AttendanceRecord> {
  return request(token, `/hr/attendance/${encodeURIComponent(id)}`);
}

export function createAttendance(token: string, input: AttendanceInput): Promise<AttendanceRecord> {
  return request(token, '/hr/attendance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function updateAttendance(
  token: string,
  id: string,
  input: Omit<AttendanceInput, 'employeeId'> & { reason: string },
): Promise<AttendanceRecord> {
  return request(token, `/hr/attendance/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function bulkAttendance(token: string, input: BulkAttendanceInput): Promise<{ created: number; attendanceDate: string }> {
  return request(token, '/hr/attendance/bulk', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function checkIn(token: string, employeeId: string): Promise<AttendanceRecord> {
  return request(token, '/hr/attendance/check-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId }),
  });
}

export function checkOut(token: string, employeeId: string): Promise<AttendanceRecord> {
  return request(token, '/hr/attendance/check-out', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId }),
  });
}

export function getEmployeeAttendance(
  token: string,
  employeeId: string,
  query: { month?: number; year?: number; page?: number; pageSize?: number },
): Promise<{ month: number; year: number; data: AttendanceRecord[]; pagination: AttendanceListResponse['pagination'] }> {
  return request(token, `/hr/employees/${encodeURIComponent(employeeId)}/attendance?${queryString(query)}`);
}

export function getEmployeeAttendanceSummary(
  token: string,
  employeeId: string,
  query: { month?: number; year?: number },
): Promise<EmployeeAttendanceSummary> {
  return request(token, `/hr/employees/${encodeURIComponent(employeeId)}/attendance/summary?${queryString(query)}`);
}

export function findEmployees(token: string, query: EmployeeListQuery): Promise<EmployeeListResponse> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  return request(token, `/hr/employees?${params.toString()}`);
}
