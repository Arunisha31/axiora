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

export function isApplicationRole(role: unknown): role is ApplicationRole {
  return typeof role === 'string' && (APPLICATION_ROLES as readonly string[]).includes(role);
}
