import { describe, expect, it, vi } from 'vitest';
import { getHROverview } from './hr.api';

describe('HR API', () => {
  it('sends access token and organization context', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ statistics: {} }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await getHROverview('access-token', 'org-1');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/hr/overview'),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer access-token',
          'X-Organization-Id': 'org-1',
        }),
      }),
    );
  });

  it('maps unauthorized and forbidden responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    await expect(getHROverview('expired', 'org-1')).rejects.toThrow('session');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    await expect(getHROverview('token', 'org-1')).rejects.toThrow('access');
  });
});
