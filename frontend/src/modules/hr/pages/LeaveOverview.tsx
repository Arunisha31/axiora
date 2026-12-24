import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StatCard from '../../../components/dashboard/StatCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { getLeaveOverview } from '../api/leave.api';
import LeaveStatusBadge from '../components/LeaveStatusBadge';
import type { LeaveOverview as LeaveOverviewData } from '../types/leave.types';
import { formatLeaveDate, leaveAccessToken } from '../leave.ui';

export default function LeaveOverview() {
  const [data, setData] = useState<LeaveOverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setData(await getLeaveOverview(await leaveAccessToken())); }
    catch (value) { setError(value instanceof Error ? value.message : 'Unable to load leave overview.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <EmptyState title="No leave data" message="Leave overview is unavailable." />;
  const stats = data.statistics;
  return (
    <section className="leave-page">
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Human Resources</span><h2>Leave overview</h2><p>{data.date} · {data.timeZone}</p></div>
        <div className="employee-page-actions">
          <Link className="employee-secondary-button" to="/dashboard/hr/leaves/requests">Review requests</Link>
          <Link className="employee-primary-button" to="/dashboard/hr/leaves/apply">Apply leave</Link>
        </div>
      </div>
      <section className="dashboard-stat-grid">
        <StatCard label="Total requests" value={stats.totalRequests} />
        <StatCard label="Pending requests" value={stats.pendingRequests} tone="amber" />
        <StatCard label="Approved requests" value={stats.approvedRequests} />
        <StatCard label="Rejected requests" value={stats.rejectedRequests} tone="rose" />
        <StatCard label="Employees on leave today" value={stats.employeesOnLeaveToday} tone="blue" />
        <StatCard label="Upcoming approved leaves" value={stats.upcomingApprovedLeaveCount} />
      </section>
      <section className="hr-chart-grid">
        <article className="dashboard-card"><header><h3>Department leave distribution</h3><p>Approved leave requests overlapping this calendar month.</p></header>
          {data.departmentDistribution.length ? <div className="hr-bars">{data.departmentDistribution.map((row) => <div key={row.departmentId}><span>{row.departmentName}</span><i><b style={{ width: `${Math.min(100, row.requestCount * 8)}%` }} /></i><strong>{row.requestCount} · {row.approvedDays} days</strong></div>)}</div> : <EmptyState title="No department leave" message="Approved requests will appear here." />}
        </article>
        <article className="dashboard-card"><header><h3>Leave type distribution</h3></header>
          {data.leaveTypeDistribution.length ? <div className="hr-bars">{data.leaveTypeDistribution.map((row) => <div key={row.leaveType.id}><span>{row.leaveType.name}</span><i><b style={{ width: `${Math.min(100, row.requestCount * 8)}%`, background: row.leaveType.color }} /></i><strong>{row.requestCount} · {row.approvedDays} days</strong></div>)}</div> : <EmptyState title="No leave types used" message="Approved requests will appear here." />}
        </article>
      </section>
      <article className="dashboard-card hr-table-card">
        <header><h3>Recent leave requests</h3></header>
        {data.recentRequests.length ? <div className="hr-table-wrap"><table><thead><tr><th>Employee</th><th>Department</th><th>Leave type</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead><tbody>
          {data.recentRequests.map((leave) => <tr key={leave.id}><td><Link to={`/dashboard/hr/leaves/${leave.id}`}>{leave.employee.employeeCode} · {leave.employee.firstName} {leave.employee.lastName}</Link></td><td>{leave.department.name}</td><td>{leave.leaveType.name}</td><td>{formatLeaveDate(leave.startDate)} – {formatLeaveDate(leave.endDate)}</td><td>{leave.requestedDays}</td><td><LeaveStatusBadge status={leave.status} /></td></tr>)}
        </tbody></table></div> : <EmptyState title="No leave requests" message="Requests created by HR will appear here." />}
      </article>
    </section>
  );
}
