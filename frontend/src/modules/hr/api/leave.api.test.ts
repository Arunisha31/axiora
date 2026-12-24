import { afterEach, describe, expect, it, vi } from 'vitest';
import { approveLeave, createLeave, getLeaves } from './leave.api';
import type { LeaveRequestInput } from '../types/leave.types';

const response = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

afterEach(() => vi.unstubAllGlobals());

describe('leave API', () => {
  it('sends bearer auth and validated list filters as query parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ data: [], pagination: {} }));
    vi.stubGlobal('fetch', fetchMock);

    await getLeaves('access-token', {
      status: 'PENDING', fromDate: '2026-03-01', page: 2, pageSize: 25,
    });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/hr/leaves?');
    expect(url).toContain('status=PENDING');
    expect(url).toContain('fromDate=2026-03-01');
    expect(options.headers).toMatchObject({ Authorization: 'Bearer access-token' });
    expect(options.headers).not.toHaveProperty('X-Organization-Id');
  });

  it('posts HR-created leave requests and approval actions with JSON bodies', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ id: 'leave-id' }))
      .mockResolvedValueOnce(response({ id: 'leave-id' }));
    vi.stubGlobal('fetch', fetchMock);
    const input: LeaveRequestInput = {
      employeeId: 'employee-id',
      leaveTypeId: 'leave-type-id',
      startDate: '2026-03-10',
      endDate: '2026-03-10',
      isHalfDay: true,
      halfDaySession: 'FIRST_HALF',
      reason: 'Medical appointment',
    };

    await createLeave('access-token', input);
    await approveLeave('access-token', 'leave-id', 'Reviewed');

    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      method: 'POST',
      body: JSON.stringify(input),
    });
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify({ remarks: 'Reviewed' }),
    });
  });

  it('surfaces forbidden access instead of returning success-shaped data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ message: 'leave.manage required' }, 403)));

    await expect(getLeaves('access-token', { page: 1, pageSize: 10 })).rejects.toThrow('You do not have permission to manage leave.');
  });
});
