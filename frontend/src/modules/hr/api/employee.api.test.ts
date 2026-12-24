import { afterEach, describe, expect, it, vi } from 'vitest';
import { employeeCodeExists, getEmployees } from './employee.api';

describe('employee API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends server-side filters, sorting and pagination without organization headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [], pagination: { page: 2, pageSize: 5, total: 8, totalPages: 2 } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await getEmployees('access-token', {
      page: 2,
      pageSize: 5,
      search: 'Ada',
      departmentId: 'department-id',
      status: 'ACTIVE',
      employmentType: 'FULL_TIME',
      sortBy: 'lastName',
      sortOrder: 'asc',
    });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsedUrl = new URL(url);
    expect(parsedUrl.pathname).toContain('/hr/employees');
    expect(parsedUrl.searchParams.get('page')).toBe('2');
    expect(parsedUrl.searchParams.get('pageSize')).toBe('5');
    expect(parsedUrl.searchParams.get('search')).toBe('Ada');
    expect(parsedUrl.searchParams.get('status')).toBe('ACTIVE');
    expect(parsedUrl.searchParams.get('sortBy')).toBe('lastName');
    expect(options.headers).toEqual({ Authorization: 'Bearer access-token' });
  });

  it('checks employee-code duplicates case-insensitively and excludes the edited record', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [{ id: 'employee-1', employeeCode: 'AX-1' }],
        pagination: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(employeeCodeExists('access-token', ' ax-1 ')).resolves.toBe(true);
    await expect(employeeCodeExists('access-token', 'AX-1', 'employee-1')).resolves.toBe(false);
  });
});
