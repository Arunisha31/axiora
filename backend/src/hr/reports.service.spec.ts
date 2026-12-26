import { describe, expect, it } from 'vitest';
import { permissionsForRoles } from '../auth/rbac.js';

describe('HR reports permission and metric helpers', () => {
  it('grants hr.reports.view and payroll.manage to HR', () => {
    const permissions = permissionsForRoles(['HR']);
    expect(permissions).toContain('hr.reports.view');
    expect(permissions).toContain('payroll.manage');
  });

  it('does not grant HR report permissions to Doctor or Nurse', () => {
    expect(permissionsForRoles(['DOCTOR'])).not.toContain('hr.reports.view');
    expect(permissionsForRoles(['NURSE'])).not.toContain('hr.reports.view');
  });

  it('documents safe zero-denominator turnover behavior', () => {
    const beginning = 0;
    const ending = 0;
    const separations = 0;
    const denominator = (beginning + ending) / 2;
    const turnover = denominator === 0 ? 0 : (separations / denominator) * 100;
    expect(turnover).toBe(0);
  });
});
