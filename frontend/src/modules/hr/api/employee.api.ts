import type {
  EmployeeDepartment,
  EmployeeInput,
  EmployeeListQuery,
  EmployeeListResponse,
  EmployeeRecord,
  EmploymentStatus,
} from '../types/employee.types';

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
    if (response.status === 403) throw new Error('You do not have permission to manage employees.');
    const body = await response.json() as { message?: string | string[] };
    const message = Array.isArray(body.message) ? body.message.join(' ') : body.message;
    throw new Error(message || `Employee request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export function getEmployees(token: string, query: EmployeeListQuery): Promise<EmployeeListResponse> {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  return request(token, `/hr/employees?${params.toString()}`);
}

export function getEmployee(token: string, id: string): Promise<EmployeeRecord> {
  return request(token, `/hr/employees/${encodeURIComponent(id)}`);
}

export function getEmployeeDepartments(token: string): Promise<EmployeeDepartment[]> {
  return request(token, '/hr/departments');
}

export async function employeeCodeExists(token: string, code: string, exceptId?: string): Promise<boolean> {
  const result = await getEmployees(token, {
    search: code.trim(),
    page: 1,
    pageSize: 100,
    sortBy: 'employeeCode',
    sortOrder: 'asc',
  });
  const normalizedCode = code.trim().toUpperCase();
  return result.data.some((employee) =>
    employee.id !== exceptId && employee.employeeCode.toUpperCase() === normalizedCode,
  );
}

export function createEmployee(token: string, input: EmployeeInput): Promise<EmployeeRecord> {
  return request(token, '/hr/employees', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function updateEmployee(token: string, id: string, input: Partial<EmployeeInput>): Promise<EmployeeRecord> {
  return request(token, `/hr/employees/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function updateEmployeeStatus(token: string, id: string, employmentStatus: EmploymentStatus): Promise<EmployeeRecord> {
  return request(token, `/hr/employees/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employmentStatus }),
  });
}
