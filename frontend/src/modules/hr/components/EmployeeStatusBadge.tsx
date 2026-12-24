import type { EmploymentStatus } from '../types/employee.types';

const labels: Record<EmploymentStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  ON_LEAVE: 'On leave',
  TERMINATED: 'Terminated',
};

export default function EmployeeStatusBadge({ status }: { status: EmploymentStatus }) {
  return <span className={`employee-status employee-status-${status.toLowerCase()}`}>{labels[status]}</span>;
}
