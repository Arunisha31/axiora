import { describe, expect, it, vi } from 'vitest';

// Vitest executes this CommonJS-style TypeScript test against the seed module.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const seedModule = await import('./seed-hr-foundation.mjs');
const { resolveOrCreateSeedUser, seedHrFoundation } = seedModule as any;

describe('HR foundation seed user resolution', () => {
  it('reuses the existing identity and email', async () => {
    const existing = { id: 'u1', keycloakId: 'kc-1', email: 'hr@example.local' };
    const db = {
      user: {
        findUnique: vi.fn()
          .mockResolvedValueOnce(existing)
          .mockResolvedValueOnce(existing),
        update: vi.fn().mockResolvedValue(existing),
      },
    };
    await expect(resolveOrCreateSeedUser(db, 'kc-1', 'hr@example.local', 'HR')).resolves.toEqual(existing);
    expect(db.user.update).toHaveBeenCalledOnce();
  });

  it('reports duplicate email belonging to another identity', async () => {
    const db = {
      user: {
        findUnique: vi.fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ id: 'u2', keycloakId: 'kc-2', email: 'hr@example.local' }),
      },
    };
    await expect(resolveOrCreateSeedUser(db, 'kc-1', 'hr@example.local', 'HR'))
      .rejects.toThrow(/belongs to Keycloak identity kc-2/);
  });

  it('reports when identity exists but email belongs to another identity', async () => {
    const db = {
      user: {
        findUnique: vi.fn()
          .mockResolvedValueOnce({ id: 'u1', keycloakId: 'kc-1', email: 'old@example.local' })
          .mockResolvedValueOnce({ id: 'u2', keycloakId: 'kc-2', email: 'hr@example.local' }),
      },
    };
    await expect(resolveOrCreateSeedUser(db, 'kc-1', 'hr@example.local', 'HR'))
      .rejects.toThrow(/belongs to Keycloak identity kc-2/);
  });

  it('creates a user when both identity and email are unused', async () => {
    const created = { id: 'u1', keycloakId: 'kc-1', email: 'hr@example.local' };
    const db = {
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(created),
      },
    };
    await expect(resolveOrCreateSeedUser(db, 'kc-1', 'hr@example.local', 'HR')).resolves.toEqual(created);
  });

  it('is repeatable for organizations, departments and employees', async () => {
    const tx = {
      organization: { upsert: vi.fn().mockResolvedValue({ id: 'org-1' }) },
      department: { upsert: vi.fn().mockResolvedValue({ id: 'dept-1' }) },
      employee: { upsert: vi.fn().mockResolvedValue({ id: 'employee-1' }) },
      membership: { upsert: vi.fn() },
      user: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        update: vi.fn(),
      },
    };
    const db = { $transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<void>) => callback(tx)) };
    await seedHrFoundation(db, {});
    await seedHrFoundation(db, {});
    expect(tx.organization.upsert).toHaveBeenCalledTimes(2);
    expect(tx.department.upsert).toHaveBeenCalledTimes(22);
    expect(tx.employee.upsert).toHaveBeenCalledTimes(40);
  });
});
