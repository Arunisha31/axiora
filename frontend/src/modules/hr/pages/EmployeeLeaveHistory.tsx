import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import StatCard from '../../../components/dashboard/StatCard';
import { getEmployeeLeaveBalances, getEmployeeLeaveHistory } from '../api/leave.api';
import LeaveStatusBadge from '../components/LeaveStatusBadge';
import type { LeaveBalance, LeaveRequest } from '../types/leave.types';
import { formatLeaveDate, leaveAccessToken } from '../leave.ui';

type HistoryData = { employee: LeaveRequest['employee']; balances: LeaveBalance[]; requests: LeaveRequest[] };
const businessToday = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const currentYear = Number(businessToday.slice(0, 4));

export default function EmployeeLeaveHistory({ employeeId }: { employeeId: string }) {
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState<HistoryData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const access = await leaveAccessToken();
      const [result, balanceResult] = await Promise.all([
        getEmployeeLeaveHistory(access, employeeId, { page: 1, pageSize: 100, sortBy: 'startDate', sortOrder: 'desc' }),
        getEmployeeLeaveBalances(access, employeeId, year),
      ]);
      setData({ employee: result.employee, balances: balanceResult.balances, requests: result.requests });
    } catch (value) { setError(value instanceof Error ? value.message : 'Unable to load employee leave history.'); }
    finally { setLoading(false); }
  }, [employeeId, year]);
  useEffect(() => { void load(); }, [load]);
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <EmptyState title="No leave history" message="Employee leave information is unavailable." />;
  const balances = data.balances;
  const pendingRequests = data.requests.filter((leave) => leave.status === 'PENDING').length;
  const approvedDays = data.requests
    .filter((leave) => leave.status === 'APPROVED')
    .reduce((sum, leave) => sum + Number(leave.requestedDays), 0);
  const upcomingLeaves = data.requests.filter((leave) => leave.status === 'APPROVED' && leave.startDate.slice(0, 10) > businessToday).length;
  return (
    <section className="leave-page">
      <div className="dashboard-welcome employee-page-heading"><div><span>Employee leave history</span><h2>{data.employee.firstName} {data.employee.lastName}</h2><p>{data.employee.employeeCode} · {data.employee.department.name}</p></div><div className="employee-page-actions"><Link className="employee-secondary-button" to={`/dashboard/hr/employees/${employeeId}`}>Employee profile</Link><label className="leave-year-picker">Year<input type="number" min="2000" max="2200" value={year} onChange={(event) => setYear(Number(event.target.value))} /></label></div></div>
      <section className="dashboard-stat-grid">
        <StatCard label="Pending requests" value={pendingRequests} tone="amber" />
        <StatCard label="Approved leave days" value={approvedDays.toFixed(2)} />
        <StatCard label="Upcoming approved leaves" value={upcomingLeaves} tone="blue" />
      </section>
      <article className="dashboard-card hr-table-card"><header><h3>Current balances · {year}</h3></header>
        {balances.length ? <div className="hr-table-wrap"><table className="leave-table"><thead><tr><th>Leave type</th><th>Allocated</th><th>Carried forward</th><th>Used</th><th>Pending</th><th>Available</th></tr></thead><tbody>{balances.map((balance) => <tr key={balance.id}><td>{balance.leaveType.name}</td><td>{balance.allocatedDays}</td><td>{balance.carriedForwardDays}</td><td>{balance.usedDays}</td><td>{balance.pendingDays}</td><td>{balance.availableDays}</td></tr>)}</tbody></table></div> : <EmptyState title="No initialized balances" message={`No leave balance has been initialized for ${year}.`} />}
      </article>
      <article className="dashboard-card hr-table-card leave-history-table"><header><h3>Leave request history</h3></header>
        {data.requests.length ? <div className="hr-table-wrap"><table className="leave-table"><thead><tr><th>Leave type</th><th>Dates</th><th>Days</th><th>Status</th><th>Reason</th></tr></thead><tbody>{data.requests.map((leave) => <tr key={leave.id}><td>{leave.leaveType.name}</td><td>{formatLeaveDate(leave.startDate)} – {formatLeaveDate(leave.endDate)}</td><td>{leave.requestedDays}</td><td><LeaveStatusBadge status={leave.status} /></td><td>{leave.reason}</td></tr>)}</tbody></table></div> : <EmptyState title="No requests" message="Employee leave requests will appear here." />}
      </article>
    </section>
  );
}
