import { afterEach, describe, expect, it, vi } from 'vitest';
import { getHROverview } from './hr.api';

describe('HR API', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the access token without organization context', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ statistics: {} }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await getHROverview('access-token');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/hr/overview'),
      { headers: { Authorization: 'Bearer access-token' } },
    );
  });

  it('maps unauthorized and forbidden responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
    await expect(getHROverview('expired')).rejects.toThrow('session');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 403 }));
    await expect(getHROverview('token')).rejects.toThrow('permission');
  });
});
