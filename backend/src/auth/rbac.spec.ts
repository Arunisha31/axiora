import { describe, expect, it } from 'vitest';
import { permissionsForRoles, ROLE_PERMISSIONS } from './rbac';

describe('application role permissions', () => {
  it('returns static predefined permissions', () => {
    expect(ROLE_PERMISSIONS.HR).toEqual(['employees.manage', 'attendance.manage', 'leave.manage', 'shift.manage', 'payroll.manage', 'hr.reports.view']);
  });

  it('does not grant roles supplied outside the allowlist', () => {
    expect(permissionsForRoles(['realm-management', 'default-roles-axiora'])).toEqual([]);
  });

  it('unions permissions for multiple roles', () => {
    expect(permissionsForRoles(['HR', 'MANAGER'])).toContain('reports.view');
  });
});
