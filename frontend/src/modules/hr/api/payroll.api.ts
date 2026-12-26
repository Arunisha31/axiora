const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string | string[] } | null;
    throw new Error(Array.isArray(body?.message) ? body.message.join(' ') : body?.message ?? `Payroll request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}
const send = <T>(token: string, path: string, method: 'POST' | 'PATCH', body: unknown) =>
  request<T>(token, path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const getPayrollOverview = (token: string) => request<import('../types/payroll.types').PayrollOverview>(token, '/hr/payroll/overview');
export const getSalaryComponents = (token: string) => request<import('../types/payroll.types').SalaryComponent[]>(token, '/hr/payroll/components');
export const createSalaryComponent = (token: string, body: unknown) => send<unknown>(token, '/hr/payroll/components', 'POST', body);
export const setSalaryComponentStatus = (token: string, id: string, isActive: boolean) => send<unknown>(token, `/hr/payroll/components/${id}/status`, 'PATCH', { isActive });
export const getSalaryStructures = (token: string) => request<unknown[]>(token, '/hr/payroll/structures');
export const getSalaryAssignments = (token: string) => request<unknown[]>(token, '/hr/payroll/assignments');
export const getPayrollRuns = (token: string) => request<import('../types/payroll.types').PayrollRun[]>(token, '/hr/payroll/runs');
export const createPayrollRun = (token: string, body: { year: number; month: number }) => send<unknown>(token, '/hr/payroll/runs', 'POST', body);
export const calculatePayrollRun = (token: string, id: string) => send<unknown>(token, `/hr/payroll/runs/${id}/calculate`, 'POST', {});
export const approvePayrollRun = (token: string, id: string) => send<unknown>(token, `/hr/payroll/runs/${id}/approve`, 'PATCH', {});
export const getPayrollSettings = (token: string) => request<unknown>(token, '/hr/payroll/settings');
export const getDepartmentPayrollReport = (token: string) => request<Array<{ departmentName: string; grossPayroll: string; deductions: string; netPayroll: string }>>(token, '/hr/payroll/reports/department');
