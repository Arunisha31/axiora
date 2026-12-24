import type { EmployeeListQuery } from '../types/employee.types';
import type {
  DepartmentEmployeeResponse,
  DepartmentInput,
  DepartmentListQuery,
  DepartmentListResponse,
  DepartmentOverview,
  DepartmentRecord,
  DepartmentStatus,
} from '../types/department.types';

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
    if (response.status === 403) throw new Error('You do not have permission to manage departments.');
    const body = await response.json() as { message?: string | string[] };
    const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
    throw new Error(message || `Department request failed (${response.status}).`);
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

export function getDepartments(token: string, query: DepartmentListQuery): Promise<DepartmentListResponse> {
  return request(token, `/hr/departments?${queryString(query)}`);
}

export function getDepartment(token: string, id: string): Promise<DepartmentRecord> {
  return request(token, `/hr/departments/${encodeURIComponent(id)}`);
}

export function getDepartmentOverview(token: string, id: string): Promise<DepartmentOverview> {
  return request(token, `/hr/departments/${encodeURIComponent(id)}/overview`);
}

export function getDepartmentEmployees(
  token: string,
  id: string,
  query: EmployeeListQuery,
): Promise<DepartmentEmployeeResponse> {
  return request(token, `/hr/departments/${encodeURIComponent(id)}/employees?${queryString(query)}`);
}

export function createDepartment(token: string, input: DepartmentInput): Promise<DepartmentRecord> {
  return request(token, '/hr/departments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function updateDepartment(token: string, id: string, input: DepartmentInput): Promise<DepartmentRecord> {
  return request(token, `/hr/departments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function updateDepartmentStatus(token: string, id: string, status: DepartmentStatus): Promise<DepartmentRecord> {
  return request(token, `/hr/departments/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}
