import type { EmployeeDepartment } from '../types/employee.types';
import type { AttendanceDisplayStatus, AttendanceListQuery } from '../types/attendance.types';

const statuses: AttendanceDisplayStatus[] = [
  'PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'ON_LEAVE', 'WEEK_OFF', 'HOLIDAY', 'NOT_MARKED',
];

export default function AttendanceFilters({
  query,
  departments,
  onChange,
}: {
  query: AttendanceListQuery;
  departments: EmployeeDepartment[];
  onChange: (changes: Partial<Pick<AttendanceListQuery, 'date' | 'search' | 'departmentId' | 'status'>>) => void;
}) {
  return (
    <div className="employee-filters attendance-filters">
      <label>Attendance date
        <input type="date" value={query.date ?? ''} onChange={(event) => onChange({ date: event.target.value })} />
      </label>
      <label>Search employee
        <input type="search" value={query.search ?? ''} placeholder="Code or name" onChange={(event) => onChange({ search: event.target.value })} />
      </label>
      <label>Department
        <select value={query.departmentId ?? ''} onChange={(event) => onChange({ departmentId: event.target.value || undefined })}>
          <option value="">All departments</option>
          {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
        </select>
      </label>
      <label>Attendance status
        <select
          value={query.status ?? ''}
          onChange={(event) => onChange({ status: (event.target.value || undefined) as AttendanceDisplayStatus | undefined })}
        >
          <option value="">All statuses</option>
          {statuses.map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}
        </select>
      </label>
    </div>
  );
}
