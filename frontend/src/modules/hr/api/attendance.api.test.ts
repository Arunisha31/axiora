import { afterEach, describe, expect, it, vi } from 'vitest';
import { bulkAttendance, getAttendance, getAttendanceOverview } from './attendance.api';

describe('attendance API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('retrieves attendance statistics using the refreshed bearer-token contract', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ statistics: { present: 2 } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await getAttendanceOverview('access-token', '2026-12-24');

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new URL(url).pathname).toContain('/hr/attendance/overview');
    expect(new URL(url).searchParams.get('date')).toBe('2026-12-24');
    expect(options.headers).toEqual({ Authorization: 'Bearer access-token' });
  });

  it('sends roster filters, sorting, and pagination without organization headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: [], pagination: { page: 2, pageSize: 25, total: 0, totalPages: 0 } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await getAttendance('access-token', {
      date: '2026-12-24',
      status: 'NOT_MARKED',
      search: 'Ada',
      departmentId: 'department-1',
      page: 2,
      pageSize: 25,
      sortBy: 'lastName',
      sortOrder: 'desc',
    });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsedUrl = new URL(url);
    expect(parsedUrl.searchParams.get('date')).toBe('2026-12-24');
    expect(parsedUrl.searchParams.get('status')).toBe('NOT_MARKED');
    expect(parsedUrl.searchParams.get('sortOrder')).toBe('desc');
    expect(options.headers).toEqual({ Authorization: 'Bearer access-token' });
  });

  it('bulk marks only selected employees and surfaces authorization errors', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({ created: 2, attendanceDate: '2026-12-24' }),
    }).mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ message: 'Insufficient permissions' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const input = {
      attendanceDate: '2026-12-24',
      employeeIds: ['employee-1', 'employee-2'],
      status: 'PRESENT' as const,
      checkInTime: null,
      checkOutTime: null,
      remarks: null,
    };
    await expect(bulkAttendance('access-token', input)).resolves.toEqual({
      created: 2,
      attendanceDate: '2026-12-24',
    });
    await expect(getAttendanceOverview('access-token')).rejects.toThrow(
      'You do not have permission to manage attendance.',
    );

    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(options.method).toBe('POST');
    expect(options.headers).toEqual({ Authorization: 'Bearer access-token', 'Content-Type': 'application/json' });
    expect(options.body).toBe(JSON.stringify(input));
  });
});
