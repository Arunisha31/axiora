const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string | string[] } | null;
    throw new Error(Array.isArray(body?.message) ? body.message.join(' ') : body?.message ?? `Report request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export const getReportOverview = (token: string) => request<import('../types/reports.types').ReportOverview>(token, '/hr/reports/overview');
export const getReport = (token: string, category: 'workforce' | 'departments' | 'attendance' | 'leaves' | 'shifts' | 'payroll', query = '') =>
  request<unknown>(token, `/hr/reports/${category}${query}`);
export const getReportMetadata = (token: string) => request<Record<string, string[]>>(token, '/hr/reports/metadata');
export async function exportReport(token: string, input: {
  category: 'employee' | 'department' | 'attendance' | 'leave' | 'shift' | 'payroll';
  fields: string[];
  format: 'csv' | 'xlsx' | 'pdf';
  title: string;
  startDate?: string;
  endDate?: string;
}) {
  const response = await fetch(`${baseUrl}/hr/reports/export`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(`Report export failed (${response.status})`);
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? `${input.category}-report.${input.format}`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
