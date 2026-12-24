import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { keycloak } from '../../../App';
import StatCard from '../../../components/dashboard/StatCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import AttendanceStatusBadge from '../components/AttendanceStatusBadge';
import { getAttendanceOverview } from '../api/attendance.api';
import type { AttendanceOverview as AttendanceOverviewData } from '../types/attendance.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

function displayTime(value: string | null, timeZone: string) {
  return value
    ? new Intl.DateTimeFormat(undefined, { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(value))
    : '—';
}

export default function AttendanceOverview() {
  const [data, setData] = useState<AttendanceOverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAttendanceOverview(await accessToken()));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load attendance overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <EmptyState title="No attendance data" message="Attendance overview is unavailable." />;

  const stats = data.statistics;
  return (
    <section className="attendance-page">
      <div className="dashboard-welcome attendance-page-heading">
        <div><span>Human Resources</span><h2>Attendance overview</h2><p>{data.date} · Timezone: {data.timeZone}</p></div>
        <div className="employee-page-actions">
          <Link className="employee-secondary-button" to="/dashboard/hr/attendance/daily">Daily attendance</Link>
          <Link className="employee-primary-button" to="/dashboard/hr/attendance/mark">Mark attendance</Link>
        </div>
      </div>
      <section className="dashboard-stat-grid attendance-stat-grid">
        <StatCard label="Eligible employees" value={stats.totalEligibleEmployees} />
        <StatCard label="Present" value={stats.present} />
        <StatCard label="Absent" value={stats.absent} tone="rose" />
        <StatCard label="Late arrivals" value={stats.late} tone="amber" />
        <StatCard label="Half-day" value={stats.halfDay} tone="blue" />
        <StatCard label="On leave" value={stats.onLeave} tone="amber" />
        <StatCard label="Not yet marked" value={stats.notMarked} />
        <StatCard
          label="Attendance"
          value={`${stats.attendancePercentage}%`}
          detail="Half-days = 0.5; excludes leave, week-off and holidays."
        />
      </section>
      <section className="hr-chart-grid attendance-chart-grid">
        <article className="dashboard-card">
          <header><h3>Department attendance</h3><p>Percentages weight half-days as 0.5 and exclude leave, week-off, and holiday records.</p></header>
          {data.departmentDistribution.length ? (
            <div className="hr-bars">
              {data.departmentDistribution.map((department) => (
                <div key={department.departmentId}>
                  <span>{department.departmentName}</span>
                  <i><b style={{ width: `${Math.min(100, department.attendancePercentage)}%` }} /></i>
                  <strong>{department.attendancePercentage}% · {department.present}/{department.eligibleEmployees}</strong>
                </div>
              ))}
            </div>
          ) : <EmptyState title="No departments" message="Eligible department records will appear here." />}
        </article>
        <article className="dashboard-card attendance-average-card">
          <header><h3>Working hours</h3><p>Average for records with completed check-in and check-out.</p></header>
          <strong>{Math.floor(stats.averageWorkingMinutes / 60)}h {stats.averageWorkingMinutes % 60}m</strong>
        </article>
      </section>
      <article className="dashboard-card hr-table-card attendance-recent-card">
        <header><h3>Recent check-in and check-out activity</h3><p>Most recently updated records for {data.date}.</p></header>
        {data.recentActivity.length ? (
          <div className="hr-table-wrap"><table><thead><tr><th>Employee</th><th>Department</th><th>Check-in</th><th>Check-out</th><th>Status</th></tr></thead>
            <tbody>{data.recentActivity.map((record) => (
              <tr key={record.id}>
                <td>{record.employee?.employeeCode} · {record.employee?.firstName} {record.employee?.lastName}</td>
                <td>{record.employee?.department.name}</td>
                <td>{displayTime(record.checkInAt, data.timeZone)}</td>
                <td>{displayTime(record.checkOutAt, data.timeZone)}</td>
                <td><AttendanceStatusBadge status={record.status} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <EmptyState title="No recent activity" message="Check-in and check-out events will appear here." />}
      </article>
    </section>
  );
}
