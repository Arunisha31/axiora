import { Link } from 'react-router-dom';
import type { DepartmentRecord, DepartmentSortField } from '../types/department.types';
import DepartmentStatusBadge from './DepartmentStatusBadge';

function displayDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

export default function DepartmentTable({
  departments,
  sortBy,
  sortOrder,
  onSort,
  onStatusChange,
}: {
  departments: DepartmentRecord[];
  sortBy: DepartmentSortField;
  sortOrder: 'asc' | 'desc';
  onSort: (field: DepartmentSortField) => void;
  onStatusChange: (department: DepartmentRecord) => void;
}) {
  const sortButton = (label: string, field: DepartmentSortField) => (
    <button className="employee-sort-button" type="button" onClick={() => onSort(field)}>
      {label}{sortBy === field ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''}
    </button>
  );

  return (
    <div className="employee-table-wrap">
      <table className="employee-table department-table">
        <thead><tr>
          <th>{sortButton('Code', 'code')}</th>
          <th>{sortButton('Department', 'name')}</th>
          <th>Department head</th>
          <th>Total employees</th>
          <th>Active employees</th>
          <th>{sortButton('Status', 'status')}</th>
          <th>{sortButton('Created', 'createdAt')}</th>
          <th>Actions</th>
        </tr></thead>
        <tbody>
          {departments.map((department) => (
            <tr key={department.id}>
              <td><strong>{department.code}</strong></td>
              <td><Link className="department-name-link" to={`/dashboard/hr/departments/${department.id}`}>{department.name}</Link></td>
              <td>{department.headEmployee ? `${department.headEmployee.firstName} ${department.headEmployee.lastName}` : 'Not assigned'}</td>
              <td>{department.totalEmployees ?? 0}</td>
              <td>{department.activeEmployees ?? 0}</td>
              <td><DepartmentStatusBadge status={department.isActive ? 'ACTIVE' : 'INACTIVE'} /></td>
              <td>{displayDate(department.createdAt)}</td>
              <td>
                <div className="employee-actions">
                  <Link to={`/dashboard/hr/departments/${department.id}`}>View</Link>
                  <Link to={`/dashboard/hr/departments/${department.id}/edit`}>Edit</Link>
                  <button type="button" onClick={() => onStatusChange(department)}>
                    {department.isActive ? 'Deactivate' : 'Reactivate'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
