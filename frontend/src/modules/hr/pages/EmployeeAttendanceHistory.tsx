import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keycloak } from '../../../App';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import AttendanceCalendar from '../components/AttendanceCalendar';
import AttendanceStatusBadge from '../components/AttendanceStatusBadge';
import { findEmployees, getEmployeeAttendanceSummary } from '../api/attendance.api';
import type { EmployeeAttendanceSummary } from '../types/attendance.types';
import type { EmployeeRecord } from '../types/employee.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

const monthNames = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function EmployeeAttendanceHistory({ employeeId }: { employeeId?: string }) {
  const [search, setSearch] = useState('');
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(employeeId ?? '');
  const [period, setPeriod] = useState<{ month: number; year: number } | null>(null);
  const [summary, setSummary] = useState<EmployeeAttendanceSummary | null>(null);
  const [loading, setLoading] = useState(Boolean(employeeId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (employeeId) setSelectedEmployeeId(employeeId);
  }, [employeeId]);

  useEffect(() => {
    if (!selectedEmployeeId) return;
    let active = true;
    setLoading(true);
    void (async () => {
      try {
        const next = await getEmployeeAttendanceSummary(await accessToken(), selectedEmployeeId, period ?? {});
        if (!active) return;
        setSummary(next);
        if (!period) setPeriod({ month: next.month, year: next.year });
        setError(null);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load employee attendance history.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [period, selectedEmployeeId]);

  const loadEmployees = useCallback(async () => {
    try {
      const result = await findEmployees(await accessToken(), {
        search,
        page: 1,
        pageSize: 100,
        sortBy: 'lastName',
        sortOrder: 'asc',
      });
      setEmployees(result.data);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to search employees.');
    }
  }, [search]);

  useEffect(() => {
    if (!employeeId) void loadEmployees();
  }, [employeeId, loadEmployees]);

  const changePeriod = (month: number, year: number) => {
    setSummary(null);
    setPeriod({ month, year });
  };

  if (employeeId && loading && !summary) return <LoadingSkeleton />;
  if (employeeId && error && !summary) return <ErrorState message={error} />;
  if (!employeeId && !selectedEmployeeId) {
    return (
      <section className="employee-page attendance-page">
        <div className="dashboard-welcome employee-page-heading">
          <div><span>Attendance management</span><h2>Attendance history</h2><p>Search for an employee to review their monthly records.</p></div>
        </div>
        <section className="dashboard-card attendance-history-directory">
          <label>Search employees<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Employee code or name" /></label>
          {error && <ErrorState message={error} />}
          {employees.length ? (
            <div className="employee-table-wrap"><table className="employee-table">
              <thead><tr><th>Code</th><th>Employee</th><th>Department</th><th>Employment status</th><th>Action</th></tr></thead>
              <tbody>{employees.map((employee) => (
                <tr key={employee.id}>
                  <td>{employee.employeeCode}</td><td>{employee.firstName} {employee.lastName}</td>
                  <td>{employee.department.name}</td><td>{employee.employmentStatus}</td>
                  <td><Link className="department-name-link" to={`/dashboard/hr/attendance/history/${employee.id}`}>View history</Link></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <EmptyState title="No employees found" message="Try a different employee code or name." />}
        </section>
      </section>
    );
  }
  if (loading && !summary) return <LoadingSkeleton />;
  if (error && !summary) return <ErrorState message={error} />;
  if (!summary || !period) return <EmptyState title="No attendance history" message="No attendance summary is available." />;

  const yearOptions = Array.from({ length: 11 }, (_, index) => summary.year + 5 - index);
  const { statistics, employee } = summary;
  return (
    <section className="employee-page attendance-page">
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Employee attendance history</span><h2>{employee.firstName} {employee.lastName}</h2><p>{employee.employeeCode} · {employee.department.name}</p></div>
        <div className="employee-page-actions">
          <label>Month<select value={period.month} onChange={(event) => changePeriod(Number(event.target.value), period.year)}>{monthNames.map((month, index) => <option value={index + 1} key={month}>{month}</option>)}</select></label>
          <label>Year<select value={period.year} onChange={(event) => changePeriod(period.month, Number(event.target.value))}>{yearOptions.map((year) => <option key={year}>{year}</option>)}</select></label>
          <Link className="employee-secondary-button" to={`/dashboard/hr/employees/${employee.id}`}>Employee profile</Link>
        </div>
      </div>
      {error && <ErrorState message={error} />}
      <section className="dashboard-stat-grid attendance-history-stats">
        <article className="dashboard-stat-card"><div className="dashboard-stat-icon">✓</div><div><span>Present days</span><strong>{statistics.present}</strong></div></article>
        <article className="dashboard-stat-card dashboard-stat-rose"><div className="dashboard-stat-icon">!</div><div><span>Absent days</span><strong>{statistics.absent}</strong></div></article>
        <article className="dashboard-stat-card dashboard-stat-amber"><div className="dashboard-stat-icon">◷</div><div><span>Late arrivals</span><strong>{statistics.late}</strong></div></article>
        <article className="dashboard-stat-card dashboard-stat-blue"><div className="dashboard-stat-icon">½</div><div><span>Half-days</span><strong>{statistics.halfDay}</strong></div></article>
        <article className="dashboard-stat-card"><div className="dashboard-stat-icon">—</div><div><span>Leave days</span><strong>{statistics.onLeave}</strong></div></article>
        <article className="dashboard-stat-card"><div className="dashboard-stat-icon">?</div><div><span>Unmarked days</span><strong>{statistics.notMarked}</strong></div></article>
        <article className="dashboard-stat-card"><div className="dashboard-stat-icon">Σ</div><div><span>Recorded hours</span><strong>{Math.floor(statistics.totalWorkingMinutes / 60)}h {statistics.totalWorkingMinutes % 60}m</strong></div></article>
        <article className="dashboard-stat-card"><div className="dashboard-stat-icon">%</div><div><span>Attendance</span><strong>{statistics.attendancePercentage}%</strong></div></article>
      </section>
      <AttendanceCalendar summary={summary} />
      <article className="dashboard-card attendance-history-records">
        <header><h3>Daily records</h3><p>Attendance rows persisted for {monthNames[period.month - 1]} {period.year}.</p></header>
        {summary.records.length ? (
          <div className="employee-table-wrap"><table className="employee-table">
            <thead><tr><th>Date</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Status</th><th>Remarks</th><th>Action</th></tr></thead>
            <tbody>{summary.records.map((record) => (
              <tr key={record.id}>
                <td>{record.attendanceDate.slice(0, 10)}</td><td>{record.checkInAt ? new Date(record.checkInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: summary.timeZone }) : '—'}</td>
                <td>{record.checkOutAt ? new Date(record.checkOutAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: summary.timeZone }) : '—'}</td>
                <td>{record.workingMinutes === null ? '—' : `${Math.floor(record.workingMinutes / 60)}h ${record.workingMinutes % 60}m`}</td>
                <td><AttendanceStatusBadge status={record.status} /></td><td>{record.remarks || '—'}</td>
                <td><Link className="department-name-link" to={`/dashboard/hr/attendance/${record.id}/edit`}>Correct</Link></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <EmptyState title="No recorded attendance" message="No attendance entries exist for this employee in the selected month." />}
      </article>
    </section>
  );
}
