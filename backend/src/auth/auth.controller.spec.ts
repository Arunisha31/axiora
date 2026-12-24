import { Logger } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthController } from './auth.controller.js';

describe('AuthController.me', () => {
  it('returns the verified Keycloak roles without retrieving memberships', async () => {
    const upsert = vi.fn().mockResolvedValue({
      id: 'user-1',
      keycloakId: 'keycloak-user-1',
      email: 'employee@example.test',
      name: 'Employee',
    });
    const controller = new AuthController({ user: { upsert } } as never);

    const result = await controller.me({
      user: { keycloakId: 'keycloak-user-1', roles: ['HR'] },
    } as never);

    expect(result.roles).toEqual(['HR']);
    expect(result.permissions).toContain('employees.manage');
    expect(result).not.toHaveProperty('organizations');
    expect(upsert).toHaveBeenCalledWith({
      where: { keycloakId: 'keycloak-user-1' },
      create: {
        keycloakId: 'keycloak-user-1',
        email: 'keycloak-user-1@unknown.local',
        name: undefined,
      },
      update: { email: undefined, name: undefined },
    });
  });

  it('keeps role-based dashboard access available if optional user sync fails', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const controller = new AuthController({
      user: { upsert: vi.fn().mockRejectedValue(new Error('database unavailable')) },
    } as never);

    try {
      const result = await controller.me({
        user: { keycloakId: 'keycloak-user-1', roles: ['HR'] },
      } as never);

      expect(result.roles).toEqual(['HR']);
      expect(result.permissions).toContain('employees.manage');
    } finally {
      warn.mockRestore();
    }
  });
});
