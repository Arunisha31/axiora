import type { ApplicationRole } from './roles';

export type NavItem = {
  label: string;
  path: string;
  icon: 'home' | 'people' | 'calendar' | 'patient' | 'medical' | 'nursing' | 'report' | 'settings';
  children?: NavItem[];
};

export const ROLE_NAVIGATION: Record<ApplicationRole, NavItem[]> = {
  ORG_ADMIN: [
    { label: 'Overview', path: '/dashboard/admin', icon: 'home' },
    { label: 'Employees', path: '/dashboard/admin/employees', icon: 'people' },
    { label: 'Roles & Access', path: '/dashboard/admin/roles', icon: 'settings' },
    { label: 'Organization', path: '/dashboard/admin/organization', icon: 'settings' },
  ],
  HR: [
    { label: 'Overview', path: '/dashboard/hr', icon: 'home' },
    { label: 'Employees', path: '/dashboard/hr/employees', icon: 'people' },
    { label: 'Attendance', path: '/dashboard/hr/attendance', icon: 'calendar' },
    { label: 'Leave', path: '/dashboard/hr/leave', icon: 'calendar' },
    { label: 'Payroll', path: '/dashboard/hr/payroll', icon: 'report' },
  ],
  RECEPTIONIST: [
    { label: 'Overview', path: '/dashboard/receptionist', icon: 'home' },
    { label: 'Patients', path: '/dashboard/receptionist/patient-registration', icon: 'patient' },
    { label: 'Appointments', path: '/dashboard/receptionist/appointments', icon: 'calendar' },
    { label: 'Patient queue', path: '/dashboard/receptionist/queue', icon: 'people' },
  ],
  DOCTOR: [
    { label: 'Overview', path: '/dashboard/doctor', icon: 'home' },
    { label: 'Assigned patients', path: '/dashboard/doctor/patients', icon: 'patient' },
    { label: 'Consultations', path: '/dashboard/doctor/consultations', icon: 'medical' },
    { label: 'Medical records', path: '/dashboard/doctor/records', icon: 'medical' },
  ],
  NURSE: [
    { label: 'Overview', path: '/dashboard/nurse', icon: 'home' },
    { label: 'Assigned patients', path: '/dashboard/nurse/patients', icon: 'patient' },
    { label: 'Vital signs', path: '/dashboard/nurse/vitals', icon: 'nursing' },
    { label: 'Tasks', path: '/dashboard/nurse/tasks', icon: 'calendar' },
    { label: 'Wards', path: '/dashboard/nurse/wards', icon: 'nursing' },
  ],
  MANAGER: [
    { label: 'Overview', path: '/dashboard/manager', icon: 'home' },
    { label: 'Analytics', path: '/dashboard/manager/analytics', icon: 'report' },
    { label: 'Departments', path: '/dashboard/manager/departments', icon: 'people' },
    { label: 'Operations', path: '/dashboard/manager/operations', icon: 'settings' },
  ],
};
