import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDepartment,
  getDepartmentEmployees,
  getDepartments,
  updateDepartmentStatus,
} from './department.api';

describe('department API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the paginated department endpoint without an organization header', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await getDepartments('token', {
      page: 1,
      pageSize: 10,
      sortBy: 'name',
      sortOrder: 'asc',
      status: 'ACTIVE',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/hr/departments?page=1&pageSize=10&sortBy=name&sortOrder=asc&status=ACTIVE'),
      expect.objectContaining({ headers: { Authorization: 'Bearer token' } }),
    );
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('X-Organization-Id');
  });

  it('preserves department employee listing filters in the nested endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [], pagination: {} }) });
    vi.stubGlobal('fetch', fetchMock);

    await getDepartmentEmployees('token', 'department-id', {
      page: 2,
      pageSize: 25,
      status: 'ACTIVE',
      sortBy: 'lastName',
      sortOrder: 'asc',
    });

    expect(fetchMock.mock.calls[0][0]).toContain('/hr/departments/department-id/employees?page=2&pageSize=25&status=ACTIVE&sortBy=lastName&sortOrder=asc');
  });

  it('sends department changes and status changes using the department APIs', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'department-id' }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'department-id', isActive: false }) });
    vi.stubGlobal('fetch', fetchMock);

    await createDepartment('token', {
      code: 'CARDIO',
      name: 'Cardiology',
      description: null,
      status: 'ACTIVE',
      headEmployeeId: null,
    });
    await updateDepartmentStatus('token', 'department-id', 'INACTIVE');

    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ code: 'CARDIO', name: 'Cardiology' });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'PATCH' });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ status: 'INACTIVE' });
  });
});
