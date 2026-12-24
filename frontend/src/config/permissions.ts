export const PERMISSIONS = {
  EMPLOYEE_MANAGEMENT: 'employees.manage',
  LEAVE_MANAGEMENT: 'leave.manage',
  PATIENT_REGISTRATION: 'patients.register',
  APPOINTMENT_MANAGEMENT: 'appointments.manage',
  PATIENT_QUEUE: 'patient.queue.manage',
  ASSIGNED_PATIENT_MANAGEMENT: 'assigned-patients.manage',
  MEDICAL_RECORDS: 'medical-records.manage',
  PRESCRIPTIONS: 'prescriptions.manage',
  CONSULTATIONS: 'consultations.manage',
  VITAL_SIGNS: 'vital-signs.manage',
  NURSING_TASKS: 'nursing-tasks.manage',
  WARD_MANAGEMENT: 'ward.manage',
  ATTENDANCE: 'attendance.manage',
  PAYROLL: 'payroll.manage',
  REPORTS: 'reports.view',
  DEPARTMENT_MANAGEMENT: 'departments.manage',
  OPERATIONAL_MANAGEMENT: 'operations.manage',
  EMPLOYEE_ACCOUNT_MANAGEMENT: 'employees.accounts',
  ORGANIZATION_SETTINGS: 'organization.settings',
  ROLE_MANAGEMENT: 'roles.manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
