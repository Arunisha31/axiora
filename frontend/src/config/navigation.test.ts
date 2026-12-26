import { describe, expect, it } from 'vitest';
import { flattenNavigation, ROLE_NAVIGATION } from './navigation';

describe('role navigation', () => {
  it('keeps role navigation isolated', () => {
    const hr = flattenNavigation(ROLE_NAVIGATION.HR).map((item) => item.path);
    const doctor = flattenNavigation(ROLE_NAVIGATION.DOCTOR).map((item) => item.path);
    expect(hr).toContain('/dashboard/hr/payroll/overview');
    expect(hr).toContain('/dashboard/hr/reports/overview');
    expect(hr).not.toContain('/dashboard/doctor/patients');
    expect(doctor).not.toContain('/dashboard/hr/payroll');
  });

  it('gives every navigation item a unique id', () => {
    for (const items of Object.values(ROLE_NAVIGATION)) {
      const ids = flattenNavigation(items).map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('filters nested items by verified permissions', () => {
    const hrEmployees = ROLE_NAVIGATION.HR.find((item) => item.id === 'hr-employees');
    expect(hrEmployees?.children?.some((child) => child.requiredPermissions?.includes('employees.manage'))).toBe(true);
    expect(hrEmployees?.children?.some((child) => child.label === 'Department Management')).toBe(true);
    const hrAttendance = ROLE_NAVIGATION.HR.find((item) => item.id === 'hr-attendance');
    expect(hrAttendance?.children?.map((child) => child.label)).toEqual(['Attendance Overview', 'Daily Attendance', 'Mark Attendance', 'Attendance History']);
    const hrShifts = ROLE_NAVIGATION.HR.find((item) => item.id === 'hr-shifts');
    expect(hrShifts?.requiredPermissions).toContain('shift.manage');
    expect(hrShifts?.children?.map((child) => child.path)).toEqual(['/dashboard/hr/shifts/overview', '/dashboard/hr/shifts/roster', '/dashboard/hr/shifts/templates', '/dashboard/hr/shifts/rotations']);
  });
});
