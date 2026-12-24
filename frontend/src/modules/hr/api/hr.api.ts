import type { HROverview } from '../types/hr.types';

export async function getHROverview(token: string, organizationId: string): Promise<HROverview> {
  const baseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';
  const response = await fetch(`${baseUrl}/hr/overview`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Organization-Id': organizationId,
    },
  });
  if (response.status === 401) throw new Error('Your session is no longer valid.');
  if (response.status === 403) throw new Error('You do not have access to this organization or HR data.');
  if (!response.ok) throw new Error(`HR overview request failed (${response.status})`);
  return response.json();
}
