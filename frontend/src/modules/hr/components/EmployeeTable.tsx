import { Link } from 'react-router-dom';
import EmployeeStatusBadge from './EmployeeStatusBadge';
import type { EmployeeRecord, EmployeeSortField } from '../types/employee.types';

function initials(employee: EmployeeRecord) {
  return `${employee.firstName.trim().charAt(0)}${employee.lastName.trim().charAt(0)}`.toUpperCase();
}

function displayDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

export default function EmployeeTable({
  employees,
  sortBy,
  sortOrder,
  onSort,
  onStatusChange,
}: {
  employees: EmployeeRecord[];
  sortBy: EmployeeSortField;
  sortOrder: 'asc' | 'desc';
  onSort: (field: EmployeeSortField) => void;
  onStatusChange: (employee: EmployeeRecord) => void;
}) {
  const sortButton = (label: string, field: EmployeeSortField) => (
    <button className="employee-sort-button" type="button" onClick={() => onSort(field)}>
      {label}{sortBy === field ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''}
    </button>
  );

  return (
    <div className="employee-table-wrap">
      <table className="employee-table">
        <thead>
          <tr>
            <th>{sortButton('Employee ID', 'employeeCode')}</th>
            <th>{sortButton('Employee', 'firstName')}</th>
            <th>Email / Phone</th>
            <th>Department</th>
            <th>{sortButton('Designation', 'designation')}</th>
            <th>Employment type</th>
            <th>{sortButton('Joining date', 'joiningDate')}</th>
            <th>{sortButton('Status', 'employmentStatus')}</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {employees.map((employee) => (
            <tr key={employee.id}>
              <td><strong>{employee.employeeCode}</strong></td>
              <td><div className="employee-person"><span className="employee-avatar">{initials(employee)}</span><span>{employee.firstName} {employee.lastName}</span></div></td>
              <td><span>{employee.email}</span><small className="employee-secondary">{employee.phone || 'No phone'}</small></td>
              <td>{employee.department.name}</td>
              <td>{employee.designation}</td>
              <td>{employee.employmentType.replace('_', ' ')}</td>
              <td>{displayDate(employee.joiningDate)}</td>
              <td><EmployeeStatusBadge status={employee.employmentStatus} /></td>
              <td>
                <div className="employee-actions">
                  <Link to={`/dashboard/hr/employees/${employee.id}`}>View</Link>
                  <Link to={`/dashboard/hr/employees/${employee.id}/edit`}>Edit</Link>
                  <button type="button" onClick={() => onStatusChange(employee)}>
                    {employee.employmentStatus === 'INACTIVE' ? 'Reactivate' : 'Deactivate'}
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
