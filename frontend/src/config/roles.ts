export const APPLICATION_ROLES = [
  'ORG_ADMIN',
  'HR',
  'RECEPTIONIST',
  'DOCTOR',
  'NURSE',
  'MANAGER',
] as const;

export type ApplicationRole = (typeof APPLICATION_ROLES)[number];

export const ROLE_DASHBOARD_PATH: Record<ApplicationRole, string> = {
  ORG_ADMIN: '/dashboard/admin',
  HR: '/dashboard/hr',
  RECEPTIONIST: '/dashboard/receptionist',
  DOCTOR: '/dashboard/doctor',
  NURSE: '/dashboard/nurse',
  MANAGER: '/dashboard/manager',
};

export const ROLE_LABELS: Record<ApplicationRole, string> = {
  ORG_ADMIN: 'Organization Admin',
  HR: 'Human Resources',
  RECEPTIONIST: 'Receptionist',
  DOCTOR: 'Doctor',
  NURSE: 'Nurse',
  MANAGER: 'Manager',
};

export const ROLE_PRIORITY: readonly ApplicationRole[] = [
  'ORG_ADMIN',
  'HR',
  'RECEPTIONIST',
  'DOCTOR',
  'NURSE',
  'MANAGER',
];

export const ROLE_PERMISSIONS: Record<ApplicationRole, readonly string[]> = {
  ORG_ADMIN: ['employees.accounts', 'roles.manage', 'organization.settings'],
  HR: ['employees.manage', 'attendance.manage', 'leave.manage', 'shift.manage', 'payroll.manage'],
  RECEPTIONIST: ['patients.register', 'appointments.manage', 'patient.queue.manage'],
  DOCTOR: ['assigned-patients.manage', 'medical-records.manage', 'prescriptions.manage', 'consultations.manage'],
  NURSE: ['assigned-patients.manage', 'vital-signs.manage', 'nursing-tasks.manage', 'ward.manage'],
  MANAGER: ['reports.view', 'departments.manage', 'operations.manage'],
};

export function isApplicationRole(role: unknown): role is ApplicationRole {
  return typeof role === 'string' && (APPLICATION_ROLES as readonly string[]).includes(role);
}
