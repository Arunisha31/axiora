export const APPLICATION_ROLES = [
  'ORG_ADMIN',
  'HR',
  'RECEPTIONIST',
  'DOCTOR',
  'NURSE',
  'MANAGER',
] as const;

export type ApplicationRole = (typeof APPLICATION_ROLES)[number];
export type Permission =
  | 'employees.manage' | 'leave.manage' | 'attendance.manage' | 'shift.manage' | 'payroll.manage' | 'hr.reports.view'
  | 'patients.register' | 'appointments.manage' | 'patient.queue.manage'
  | 'assigned-patients.manage' | 'medical-records.manage' | 'prescriptions.manage'
  | 'consultations.manage' | 'vital-signs.manage' | 'nursing-tasks.manage'
  | 'ward.manage' | 'reports.view' | 'departments.manage' | 'operations.manage'
  | 'employees.accounts' | 'roles.manage' | 'organization.settings';

export const ROLE_PERMISSIONS: Record<ApplicationRole, readonly Permission[]> = {
  ORG_ADMIN: ['employees.accounts', 'roles.manage', 'organization.settings'],
  HR: ['employees.manage', 'attendance.manage', 'leave.manage', 'shift.manage', 'payroll.manage', 'hr.reports.view'],
  RECEPTIONIST: ['patients.register', 'appointments.manage', 'patient.queue.manage'],
  DOCTOR: ['assigned-patients.manage', 'medical-records.manage', 'prescriptions.manage', 'consultations.manage'],
  NURSE: ['assigned-patients.manage', 'vital-signs.manage', 'nursing-tasks.manage', 'ward.manage'],
  MANAGER: ['reports.view', 'departments.manage', 'operations.manage'],
};

export function isApplicationRole(role: unknown): role is ApplicationRole {
  return typeof role === 'string' && (APPLICATION_ROLES as readonly string[]).includes(role);
}

export function permissionsForRoles(roles: readonly string[]): Permission[] {
  const permissions = new Set<Permission>();
  for (const role of roles) {
    if (isApplicationRole(role)) {
      ROLE_PERMISSIONS[role].forEach((permission) => permissions.add(permission));
    }
  }
  return [...permissions];
}
