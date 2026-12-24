import { useCallback, useEffect, useState } from 'react';
import { keycloak, useAuth } from '../../../App';
import StatCard from '../../../components/dashboard/StatCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { getHROverview } from '../api/hr.api';
import type { HROverview as HROverviewData } from '../types/hr.types';

export default function HROverview() {
  const auth = useAuth();
  const [data, setData] = useState<HROverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { activeOrganizationId: organizationId, organizations, organizationsReady, organizationsError, selectOrganization } = auth;

  const load = useCallback(async () => {
    if (!organizationsReady) return;
    if (!organizationId) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await keycloak.updateToken(30);
      if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
      setData(await getHROverview(keycloak.token, organizationId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load HR overview.');
    } finally {
      setLoading(false);
    }
  }, [organizationId, organizationsReady]);

  useEffect(() => { void load(); }, [load]);

  if (!organizationsReady) return <LoadingSkeleton />;
  if (organizationsError) {
    return <EmptyState title="Organization membership unavailable" message={`Verified organization memberships could not be loaded: ${organizationsError}`} />;
  }
  if (organizations.length > 1 && !organizationId) {
    return (
      <section>
        <div className="dashboard-welcome"><div><span>Human Resources</span><h2>Select an organization</h2><p>Choose an organization you are authorized to access.</p></div></div>
        <label>
          Organization
          <select value="" onChange={(event) => selectOrganization(event.target.value)}>
            <option value="" disabled>Select an organization</option>
            {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
          </select>
        </label>
      </section>
    );
  }
  if (!organizationId) {
    return (
      <section>
        <div className="dashboard-welcome"><div><span>Human Resources</span><h2>Organization membership required</h2><p>Your dashboard access remains available, but HR data requires a verified organization membership.</p></div></div>
        <EmptyState title="No organization membership found" message="Ask an organization administrator to verify your membership before accessing tenant HR data." />
      </section>
    );
  }
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <EmptyState title="No HR data" message="No overview data was returned." />;

  const stats = data.statistics;
  const maxDepartment = Math.max(1, ...data.departmentDistribution.map((row) => row.count));
  const maxType = Math.max(1, ...data.employmentTypeDistribution.map((row) => row.count));
  return (
    <section>
      <div className="dashboard-welcome">
        <div><span>Human Resources</span><h2>Welcome back, {auth.employeeName || 'Employee'}</h2><p>{new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date())}</p></div>
        <button type="button">Today</button>
      </div>
      <section className="dashboard-stat-grid">
        <StatCard label="Total Employees" value={stats.totalEmployees} />
        <StatCard label="Active Employees" value={stats.activeEmployees} />
        <StatCard label="On Leave" value={stats.onLeaveEmployees} tone="amber" />
        <StatCard label="New Joiners" value={stats.newEmployeesThisMonth} tone="blue" />
        <StatCard label="Departments" value={stats.activeDepartments} />
        <StatCard label="Inactive Employees" value={stats.inactiveEmployees} tone="rose" />
      </section>
      <section className="hr-chart-grid">
        <article className="dashboard-card"><header><h3>Employees by department</h3></header>{data.departmentDistribution.length ? <div className="hr-bars">{data.departmentDistribution.map((row) => <div key={row.departmentId}><span>{row.departmentName}</span><i><b style={{ width: `${(row.count / maxDepartment) * 100}%` }} /></i><strong>{row.count}</strong></div>)}</div> : <EmptyState title="No department data" message="No employees are assigned to departments." />}</article>
        <article className="dashboard-card"><header><h3>Employment types</h3></header>{data.employmentTypeDistribution.length ? <div className="hr-bars">{data.employmentTypeDistribution.map((row) => <div key={row.employmentType}><span>{row.employmentType}</span><i><b style={{ width: `${(row.count / maxType) * 100}%` }} /></i><strong>{row.count}</strong></div>)}</div> : <EmptyState title="No employment data" message="No employees are available." />}</article>
      </section>
      <article className="dashboard-card hr-table-card">
        <header><h3>Recent employees</h3></header>
        {data.recentEmployees.length ? <div className="hr-table-wrap"><table><thead><tr><th>Code</th><th>Name</th><th>Department</th><th>Designation</th><th>Joined</th><th>Status</th></tr></thead><tbody>{data.recentEmployees.map((employee) => <tr key={employee.id}><td>{employee.employeeCode}</td><td>{employee.firstName} {employee.lastName}</td><td>{employee.department.name}</td><td>{employee.designation}</td><td>{new Date(employee.joiningDate).toLocaleDateString()}</td><td>{employee.employmentStatus}</td></tr>)}</tbody></table></div> : <EmptyState title="No recent employees" message="Employee records will appear here." />}
      </article>
    </section>
  );
}
