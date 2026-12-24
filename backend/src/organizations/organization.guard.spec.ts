import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import { OrganizationGuard } from './organization.guard.js';

function createContext(request: Record<string, unknown>) {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('OrganizationGuard', () => {
  it('accepts a verified membership for the authenticated Keycloak identity', async () => {
    const findFirst = vi.fn().mockResolvedValue({ id: 'membership-1' });
    const request = {
      headers: { 'x-organization-id': 'org-1' },
      user: { keycloakId: 'keycloak-user-1' },
    };
    const guard = new OrganizationGuard({ membership: { findFirst } } as never);

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        organizationId: 'org-1',
        user: { keycloakId: 'keycloak-user-1' },
      },
    });
    expect(request).toHaveProperty('organizationId', 'org-1');
  });

  it('rejects an organization without a matching authenticated membership', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const guard = new OrganizationGuard({ membership: { findFirst } } as never);
    const request = {
      headers: { 'x-organization-id': 'org-unauthorized' },
      user: { keycloakId: 'keycloak-user-1' },
    };

    await expect(guard.canActivate(createContext(request))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
