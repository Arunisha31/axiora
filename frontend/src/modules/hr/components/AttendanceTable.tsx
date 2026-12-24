import { Link } from 'react-router-dom';
import type {
  AttendanceDirectoryRow,
  AttendanceSortField,
} from '../types/attendance.types';
import AttendanceStatusBadge from './AttendanceStatusBadge';

function displayTime(value: string | null, timeZone: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function displayHours(minutes: number | null) {
  if (minutes === null) return '—';
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return `${hours}h ${remainder}m`;
}

export default function AttendanceTable({
  rows,
  date,
  timeZone,
  sortBy,
  sortOrder,
  selectedIds,
  onSort,
  onSelectionChange,
  onAction,
}: {
  rows: AttendanceDirectoryRow[];
  date: string;
  timeZone: string;
  sortBy: AttendanceSortField;
  sortOrder: 'asc' | 'desc';
  selectedIds: string[];
  onSort: (field: AttendanceSortField) => void;
  onSelectionChange: (employeeId: string, selected: boolean) => void;
  onAction: (row: AttendanceDirectoryRow) => void;
}) {
  const sortButton = (label: string, field: AttendanceSortField) => (
    <button className="employee-sort-button" type="button" onClick={() => onSort(field)}>
      {label}{sortBy === field ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''}
    </button>
  );

  return (
    <div className="employee-table-wrap">
      <table className="employee-table attendance-table">
        <thead><tr>
          <th>Select</th>
          <th>{sortButton('Employee code', 'employeeCode')}</th>
          <th>{sortButton('Employee', 'firstName')}</th>
          <th>{sortButton('Department', 'department')}</th>
          <th>Attendance date</th>
          <th>Check-in</th>
          <th>Check-out</th>
          <th>Working hours</th>
          <th>Status</th>
          <th>Remarks</th>
          <th>Actions</th>
        </tr></thead>
        <tbody>
          {rows.map((row) => {
            const displayedAttendance = row.attendance ?? row.openAttendance;
            return (
            <tr key={row.employee.id}>
              <td><input aria-label={`Select ${row.employee.employeeCode}`} type="checkbox" checked={selectedIds.includes(row.employee.id)} onChange={(event) => onSelectionChange(row.employee.id, event.target.checked)} /></td>
              <td><strong>{row.employee.employeeCode}</strong></td>
              <td>{row.employee.firstName} {row.employee.lastName}</td>
              <td>{row.employee.department.name}</td>
              <td>{date}</td>
              <td>{displayTime(displayedAttendance?.checkInAt ?? null, timeZone)}</td>
              <td>{displayTime(displayedAttendance?.checkOutAt ?? null, timeZone)}</td>
              <td>{displayHours(displayedAttendance?.workingMinutes ?? null)}</td>
              <td><AttendanceStatusBadge status={row.status} /></td>
              <td>{displayedAttendance?.remarks || '—'}</td>
              <td>
                <div className="employee-actions">
                  {row.openAttendance ? (
                    <>
                      <button type="button" onClick={() => onAction(row)}>Check out</button>
                      <Link to={`/dashboard/hr/attendance/${row.openAttendance.id}/edit`}>Correct</Link>
                    </>
                  ) : row.status === 'NOT_MARKED' ? (
                    <>
                      <button type="button" onClick={() => onAction(row)}>Check in</button>
                      <Link to={`/dashboard/hr/attendance/mark?employeeId=${encodeURIComponent(row.employee.id)}&date=${encodeURIComponent(date)}`}>Mark</Link>
                    </>
                  ) : row.attendance && !row.attendance.checkOutAt && row.attendance.checkInAt ? (
                    <>
                      <button type="button" onClick={() => onAction(row)}>Check out</button>
                      <Link to={`/dashboard/hr/attendance/${row.attendance.id}/edit`}>Correct</Link>
                    </>
                  ) : row.attendance ? (
                    <Link to={`/dashboard/hr/attendance/${row.attendance.id}/edit`}>Correct</Link>
                  ) : null}
                </div>
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
