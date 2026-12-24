import type { EmployeeDepartment, EmployeeListQuery, EmploymentStatus, EmploymentType } from '../types/employee.types';

type Filters = Pick<EmployeeListQuery, 'search' | 'departmentId' | 'status' | 'employmentType'>;

export default function EmployeeFilters({
  departments,
  filters,
  onChange,
}: {
  departments: EmployeeDepartment[];
  filters: Filters;
  onChange: (filters: Partial<Filters>) => void;
}) {
  return (
    <div className="employee-filters">
      <label className="employee-search">
        Search employees
        <input
          type="search"
          value={filters.search ?? ''}
          onChange={(event) => onChange({ search: event.target.value })}
          placeholder="Name, email, code, designation"
        />
      </label>
      <label>
        Department
        <select value={filters.departmentId ?? ''} onChange={(event) => onChange({ departmentId: event.target.value || undefined })}>
          <option value="">All departments</option>
          {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
        </select>
      </label>
      <label>
        Employment status
        <select value={filters.status ?? ''} onChange={(event) => onChange({ status: (event.target.value || undefined) as EmploymentStatus | undefined })}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="ON_LEAVE">On leave</option>
          <option value="TERMINATED">Terminated</option>
        </select>
      </label>
      <label>
        Employment type
        <select value={filters.employmentType ?? ''} onChange={(event) => onChange({ employmentType: (event.target.value || undefined) as EmploymentType | undefined })}>
          <option value="">All types</option>
          <option value="FULL_TIME">Full time</option>
          <option value="PART_TIME">Part time</option>
          <option value="CONTRACT">Contract</option>
          <option value="INTERN">Intern</option>
        </select>
      </label>
    </div>
  );
}
