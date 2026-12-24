import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { getEmployeeDepartments } from '../api/employee.api';
import { getLeaveCalendar, getLeaveTypes } from '../api/leave.api';
import LeaveCalendar from '../components/LeaveCalendar';
import type { EmployeeDepartment, EmployeeRecord } from '../types/employee.types';
import type { LeaveCalendar as LeaveCalendarData, LeaveType } from '../types/leave.types';
import { findEligibleEmployees, leaveAccessToken } from '../leave.ui';

const initialYear = new Date().getFullYear();
const initialMonth = new Date().getMonth() + 1;

export default function LeaveCalendarPage() {
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [departmentId, setDepartmentId] = useState('');
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [data, setData] = useState<LeaveCalendarData | null>(null);
  const [departments, setDepartments] = useState<EmployeeDepartment[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const access = await leaveAccessToken();
      const [calendar, deptOptions, leaveTypes] = await Promise.all([
        getLeaveCalendar(access, { year, month, departmentId: departmentId || undefined, employeeId: employeeId || undefined, leaveTypeId: leaveTypeId || undefined }),
        departments.length ? Promise.resolve(departments) : getEmployeeDepartments(access),
        types.length ? Promise.resolve(types) : getLeaveTypes(access),
      ]);
      setData(calendar); setDepartments(deptOptions); setTypes(leaveTypes);
      setEmployees(await findEligibleEmployees(access, employeeSearch));
    } catch (value) { setError(value instanceof Error ? value.message : 'Unable to load leave calendar.'); }
    finally { setLoading(false); }
  }, [departmentId, departments, employeeId, employeeSearch, leaveTypeId, month, types, year]);
  useEffect(() => { void load(); }, [load]);
  const changeMonth = (delta: number) => {
    const date = new Date(Date.UTC(year, month - 1 + delta, 1));
    setYear(date.getUTCFullYear()); setMonth(date.getUTCMonth() + 1);
  };
  if (loading && !data) return <LoadingSkeleton />;
  if (error && !data) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <EmptyState title="Calendar unavailable" message="No leave calendar data was returned." />;
  return (
    <section className="leave-page">
      <div className="dashboard-welcome employee-page-heading"><div><span>Leave management</span><h2>Leave calendar</h2><p>{data.eligibleEmployees} eligible employees · {data.timeZone}</p></div><Link className="employee-secondary-button" to="/dashboard/hr/leaves/requests">Requests</Link></div>
      <article className="dashboard-card leave-calendar-card">
        <header className="leave-calendar-toolbar"><div><button className="employee-secondary-button" type="button" onClick={() => changeMonth(-1)}>Previous</button><h3>{new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)))}</h3><button className="employee-secondary-button" type="button" onClick={() => changeMonth(1)}>Next</button></div>
          <label>Department<select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}><option value="">All departments</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Employee search<input value={employeeSearch} onChange={(event) => setEmployeeSearch(event.target.value)} placeholder="Name or code" /></label>
          <label>Employee<select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}><option value="">All employees</option>{employees.map((item) => <option key={item.id} value={item.id}>{item.employeeCode} · {item.firstName} {item.lastName}</option>)}</select></label>
          <label>Leave type<select value={leaveTypeId} onChange={(event) => setLeaveTypeId(event.target.value)}><option value="">All types</option>{types.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </header>
        {error && <p className="employee-inline-error" role="alert">{error}</p>}
        <LeaveCalendar data={data} />
      </article>
    </section>
  );
}
