import type { DepartmentStatus } from '../types/department.types';

export default function DepartmentStatusBadge({ status }: { status: DepartmentStatus }) {
  return (
    <span className={`employee-status employee-status-${status.toLowerCase()}`}>
      {status === 'ACTIVE' ? 'Active' : 'Inactive'}
    </span>
  );
}
