import { Logger } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthController } from './auth.controller.js';

describe('AuthController.me organization memberships', () => {
  it('returns verified organizations for the Keycloak identity', async () => {
    const controller = new AuthController({
      user: {
        upsert: vi.fn().mockResolvedValue({
          id: 'user-1',
          keycloakId: 'keycloak-user-1',
          email: 'employee@example.test',
          name: 'Employee',
          memberships: [{ organization: { id: 'org-1', name: 'Hospital' } }],
        }),
      },
    } as never);

    const result = await controller.me({
      user: { keycloakId: 'keycloak-user-1', roles: ['HR'] },
    } as never);

    expect(result.organizations).toEqual([{ id: 'org-1', name: 'Hospital' }]);
    expect(result.organizationMembershipsAvailable).toBe(true);
  });

  it('reports a successful lookup with no organization memberships', async () => {
    const controller = new AuthController({
      user: {
        upsert: vi.fn().mockResolvedValue({
          id: 'user-1',
          keycloakId: 'keycloak-user-1',
          email: 'employee@example.test',
          name: 'Employee',
          memberships: [],
        }),
      },
    } as never);

    const result = await controller.me({
      user: { keycloakId: 'keycloak-user-1', roles: ['HR'] },
    } as never);

    expect(result.organizations).toEqual([]);
    expect(result.organizationMembershipsAvailable).toBe(true);
  });

  it('distinguishes unavailable membership lookup from no memberships', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const controller = new AuthController({
      user: { upsert: vi.fn().mockRejectedValue(new Error('database unavailable')) },
    } as never);

    try {
      const result = await controller.me({
        user: { keycloakId: 'keycloak-user-1', roles: ['HR'] },
      } as never);

      expect(result.organizations).toEqual([]);
      expect(result.organizationMembershipsAvailable).toBe(false);
      expect(result.roles).toEqual(['HR']);
    } finally {
      warn.mockRestore();
    }
  });
});
