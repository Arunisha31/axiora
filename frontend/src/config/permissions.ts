export const PERMISSIONS = {
  EMPLOYEE_MANAGEMENT: 'employees.manage',
  PATIENT_MANAGEMENT: 'patients.manage',
  APPOINTMENT_MANAGEMENT: 'appointments.manage',
  MEDICAL_RECORDS: 'medical-records.manage',
  PRESCRIPTIONS: 'prescriptions.manage',
  NURSING: 'nursing.manage',
  ATTENDANCE: 'attendance.manage',
  PAYROLL: 'payroll.manage',
  REPORTS: 'reports.view',
  ORGANIZATION_SETTINGS: 'organization.settings',
  ROLE_MANAGEMENT: 'roles.manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
