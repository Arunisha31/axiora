import type { DepartmentListQuery, DepartmentStatus } from '../types/department.types';

export default function DepartmentFilters({
  filters,
  onChange,
}: {
  filters: DepartmentListQuery;
  onChange: (filters: Partial<Pick<DepartmentListQuery, 'search' | 'status'>>) => void;
}) {
  return (
    <div className="employee-filters department-filters">
      <label>Search departments
        <input
          type="search"
          value={filters.search ?? ''}
          placeholder="Code, name or description"
          onChange={(event) => onChange({ search: event.target.value })}
        />
      </label>
      <label>Status
        <select
          value={filters.status ?? ''}
          onChange={(event) => onChange({ status: (event.target.value || undefined) as DepartmentStatus | undefined })}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </label>
    </div>
  );
}
