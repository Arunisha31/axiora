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
  | 'employees.manage'
  | 'patients.manage'
  | 'appointments.manage'
  | 'medical-records.manage'
  | 'prescriptions.manage'
  | 'nursing.manage'
  | 'attendance.manage'
  | 'payroll.manage'
  | 'reports.view'
  | 'organization.settings'
  | 'roles.manage';

export const ROLE_PERMISSIONS: Record<ApplicationRole, readonly Permission[]> = {
  ORG_ADMIN: [
    'employees.manage', 'patients.manage', 'appointments.manage', 'medical-records.manage',
    'prescriptions.manage', 'nursing.manage', 'attendance.manage', 'payroll.manage',
    'reports.view', 'organization.settings', 'roles.manage',
  ],
  HR: ['employees.manage', 'attendance.manage', 'payroll.manage', 'reports.view'],
  RECEPTIONIST: ['patients.manage', 'appointments.manage'],
  DOCTOR: ['patients.manage', 'appointments.manage', 'medical-records.manage', 'prescriptions.manage', 'reports.view'],
  NURSE: ['patients.manage', 'nursing.manage', 'medical-records.manage'],
  MANAGER: ['employees.manage', 'patients.manage', 'appointments.manage', 'attendance.manage', 'payroll.manage', 'reports.view'],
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
