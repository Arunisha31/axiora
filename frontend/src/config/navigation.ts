import type { Permission } from './permissions';
import type { ApplicationRole } from './roles';

export type NavItem = {
  id: string;
  label: string;
  path: string;
  icon: 'home' | 'people' | 'calendar' | 'patient' | 'medical' | 'nursing' | 'report' | 'settings';
  order: number;
  requiredPermissions?: readonly Permission[];
  children?: NavItem[];
};

const item = (
  id: string,
  label: string,
  path: string,
  icon: NavItem['icon'],
  order: number,
  requiredPermissions?: readonly Permission[],
  children?: NavItem[],
): NavItem => ({ id, label, path, icon, order, requiredPermissions, children });

export const ROLE_NAVIGATION: Record<ApplicationRole, NavItem[]> = {
  ORG_ADMIN: [
    item('admin-dashboard', 'Dashboard', '/dashboard/admin', 'home', 1),
    item('admin-users', 'User Management', '/dashboard/admin/users', 'people', 2, ['employees.accounts']),
    item('admin-roles', 'Role Management', '/dashboard/admin/roles', 'settings', 3, ['roles.manage']),
    item('admin-departments', 'Department Management', '/dashboard/admin/departments', 'people', 4, ['organization.settings']),
    item('admin-organization', 'Organization Settings', '/dashboard/admin/organization', 'settings', 5, ['organization.settings']),
    item('admin-audit', 'Audit Logs', '/dashboard/admin/audit', 'report', 6, ['organization.settings']),
    item('admin-system', 'System Settings', '/dashboard/admin/system', 'settings', 7, ['organization.settings']),
  ],
  HR: [
    item('hr-dashboard', 'Dashboard', '/dashboard/hr', 'home', 1),
    item('hr-employees', 'Employee Management', '/dashboard/hr/employees', 'people', 2, ['employees.manage'], [
      item('hr-employees-all', 'All Employees', '/dashboard/hr/employees', 'people', 1, ['employees.manage']),
      item('hr-employees-add', 'Add Employee', '/dashboard/hr/employees/add', 'people', 2, ['employees.manage']),
      item('hr-departments', 'Department Management', '/dashboard/hr/departments', 'people', 3, ['employees.manage']),
    ]),
    item('hr-attendance', 'Attendance', '/dashboard/hr/attendance/overview', 'calendar', 3, ['attendance.manage'], [
      item('hr-attendance-overview', 'Attendance Overview', '/dashboard/hr/attendance/overview', 'calendar', 1, ['attendance.manage']),
      item('hr-attendance-daily', 'Daily Attendance', '/dashboard/hr/attendance/daily', 'calendar', 2, ['attendance.manage']),
      item('hr-attendance-mark', 'Mark Attendance', '/dashboard/hr/attendance/mark', 'calendar', 3, ['attendance.manage']),
      item('hr-attendance-history', 'Attendance History', '/dashboard/hr/attendance/history', 'calendar', 4, ['attendance.manage']),
    ]),
    item('hr-leave', 'Leave Management', '/dashboard/hr/leaves/overview', 'calendar', 4, ['leave.manage'], [
      item('hr-leave-overview', 'Leave Overview', '/dashboard/hr/leaves/overview', 'calendar', 1, ['leave.manage']),
      item('hr-leave-requests', 'Leave Requests', '/dashboard/hr/leaves/requests', 'calendar', 2, ['leave.manage']),
      item('hr-leave-apply', 'Apply Leave', '/dashboard/hr/leaves/apply', 'calendar', 3, ['leave.manage']),
      item('hr-leave-calendar', 'Leave Calendar', '/dashboard/hr/leaves/calendar', 'calendar', 4, ['leave.manage']),
      item('hr-leave-balances', 'Leave Balances', '/dashboard/hr/leaves/balances', 'calendar', 5, ['leave.manage']),
      item('hr-leave-types', 'Leave Types', '/dashboard/hr/leaves/types', 'settings', 6, ['leave.manage']),
    ]),
    item('hr-shifts', 'Shift Management', '/dashboard/hr/shifts/overview', 'calendar', 5, ['shift.manage'], [
      item('hr-shifts-overview', 'Shift Overview', '/dashboard/hr/shifts/overview', 'calendar', 1, ['shift.manage']),
      item('hr-shifts-roster', 'Roster & Assignments', '/dashboard/hr/shifts/roster', 'calendar', 2, ['shift.manage']),
      item('hr-shifts-templates', 'Shift Templates', '/dashboard/hr/shifts/templates', 'settings', 3, ['shift.manage']),
      item('hr-shifts-rotations', 'Shift Rotations', '/dashboard/hr/shifts/rotations', 'calendar', 4, ['shift.manage']),
    ]),
    item('hr-payroll', 'Payroll Management', '/dashboard/hr/payroll/overview', 'report', 6, ['payroll.manage'], [
      item('hr-payroll-overview', 'Payroll Overview', '/dashboard/hr/payroll/overview', 'report', 1, ['payroll.manage']),
      item('hr-payroll-components', 'Salary Components', '/dashboard/hr/payroll/components', 'settings', 2, ['payroll.manage']),
      item('hr-payroll-structures', 'Salary Structures', '/dashboard/hr/payroll/structures', 'settings', 3, ['payroll.manage']),
      item('hr-payroll-assignments', 'Employee Salaries', '/dashboard/hr/payroll/assignments', 'people', 4, ['payroll.manage']),
      item('hr-payroll-overtime', 'Overtime Management', '/dashboard/hr/payroll/overtime', 'calendar', 5, ['payroll.manage']),
      item('hr-payroll-processing', 'Process Payroll', '/dashboard/hr/payroll/processing', 'report', 6, ['payroll.manage']),
      item('hr-payroll-history', 'Payroll History', '/dashboard/hr/payroll/history', 'calendar', 7, ['payroll.manage']),
      item('hr-payroll-reports', 'Payroll Reports', '/dashboard/hr/payroll/reports', 'report', 8, ['payroll.manage']),
      item('hr-payroll-settings', 'Payroll Settings', '/dashboard/hr/payroll/settings', 'settings', 9, ['payroll.manage']),
    ]),
    item('hr-reports', 'HR Reports & Analytics', '/dashboard/hr/reports/overview', 'report', 7, ['hr.reports.view'], [
      item('hr-reports-overview', 'Analytics Overview', '/dashboard/hr/reports/overview', 'report', 1, ['hr.reports.view']),
      item('hr-reports-workforce', 'Workforce Reports', '/dashboard/hr/reports/workforce', 'people', 2, ['hr.reports.view']),
      item('hr-reports-departments', 'Department Reports', '/dashboard/hr/reports/departments', 'people', 3, ['hr.reports.view']),
      item('hr-reports-attendance', 'Attendance Reports', '/dashboard/hr/reports/attendance', 'calendar', 4, ['hr.reports.view']),
      item('hr-reports-leaves', 'Leave Reports', '/dashboard/hr/reports/leaves', 'calendar', 5, ['hr.reports.view']),
      item('hr-reports-shifts', 'Shift Reports', '/dashboard/hr/reports/shifts', 'calendar', 6, ['hr.reports.view']),
      item('hr-reports-payroll', 'Payroll Reports', '/dashboard/hr/reports/payroll', 'report', 7, ['hr.reports.view', 'payroll.manage']),
      item('hr-reports-custom', 'Custom Reports', '/dashboard/hr/reports/custom', 'report', 8, ['hr.reports.view']),
    ]),
  ],
  RECEPTIONIST: [
    item('reception-dashboard', 'Dashboard', '/dashboard/receptionist', 'home', 1),
    item('reception-patients', 'Patient Management', '/dashboard/receptionist/patients', 'patient', 2, ['patients.register'], [
      item('reception-register', 'Register Patient', '/dashboard/receptionist/patients/register', 'patient', 1, ['patients.register']),
      item('reception-directory', 'Patient Directory', '/dashboard/receptionist/patients/directory', 'patient', 2, ['patients.register']),
    ]),
    item('reception-appointments', 'Appointments', '/dashboard/receptionist/appointments', 'calendar', 3, ['appointments.manage'], [
      item('reception-book', 'Book Appointment', '/dashboard/receptionist/appointments/book', 'calendar', 1, ['appointments.manage']),
      item('reception-schedule', 'Appointment Schedule', '/dashboard/receptionist/appointments/schedule', 'calendar', 2, ['appointments.manage']),
    ]),
    item('reception-queue', 'Patient Queue', '/dashboard/receptionist/queue', 'people', 4, ['patient.queue.manage']),
    item('reception-checkin', 'Patient Check-in', '/dashboard/receptionist/check-in', 'patient', 5, ['patient.queue.manage']),
    item('reception-reports', 'Reception Reports', '/dashboard/receptionist/reports', 'report', 6, ['appointments.manage']),
  ],
  DOCTOR: [
    item('doctor-dashboard', 'Dashboard', '/dashboard/doctor', 'home', 1),
    item('doctor-patients', 'My Patients', '/dashboard/doctor/patients', 'patient', 2, ['assigned-patients.manage']),
    item('doctor-appointments', 'Appointments', '/dashboard/doctor/appointments', 'calendar', 3, ['consultations.manage']),
    item('doctor-consultations', 'Consultations', '/dashboard/doctor/consultations', 'medical', 4, ['consultations.manage']),
    item('doctor-records', 'Medical Records', '/dashboard/doctor/records', 'medical', 5, ['medical-records.manage']),
    item('doctor-prescriptions', 'Prescriptions', '/dashboard/doctor/prescriptions', 'medical', 6, ['prescriptions.manage']),
    item('doctor-schedule', 'My Schedule', '/dashboard/doctor/schedule', 'calendar', 7, ['consultations.manage']),
  ],
  NURSE: [
    item('nurse-dashboard', 'Dashboard', '/dashboard/nurse', 'home', 1),
    item('nurse-patients', 'Assigned Patients', '/dashboard/nurse/patients', 'patient', 2, ['assigned-patients.manage']),
    item('nurse-vitals', 'Vital Signs', '/dashboard/nurse/vitals', 'nursing', 3, ['vital-signs.manage']),
    item('nurse-tasks', 'Nursing Tasks', '/dashboard/nurse/tasks', 'nursing', 4, ['nursing-tasks.manage']),
    item('nurse-wards', 'Ward Management', '/dashboard/nurse/wards', 'nursing', 5, ['ward.manage']),
    item('nurse-medication', 'Medication Administration', '/dashboard/nurse/medication', 'medical', 6, ['nursing-tasks.manage']),
    item('nurse-schedule', 'Shift Schedule', '/dashboard/nurse/schedule', 'calendar', 7, ['nursing-tasks.manage']),
  ],
  MANAGER: [
    item('manager-dashboard', 'Dashboard', '/dashboard/manager', 'home', 1),
    item('manager-department', 'Department Overview', '/dashboard/manager/departments', 'people', 2, ['departments.manage']),
    item('manager-staff', 'Staff Overview', '/dashboard/manager/staff', 'people', 3, ['departments.manage']),
    item('manager-operations', 'Hospital Operations', '/dashboard/manager/operations', 'settings', 4, ['operations.manage']),
    item('manager-reports', 'Reports', '/dashboard/manager/reports', 'report', 5, ['reports.view']),
    item('manager-analytics', 'Analytics', '/dashboard/manager/analytics', 'report', 6, ['reports.view']),
  ],
};

export function flattenNavigation(items: readonly NavItem[]): NavItem[] {
  return items.flatMap((nav) => [nav, ...(nav.children ? flattenNavigation(nav.children) : [])]);
}
