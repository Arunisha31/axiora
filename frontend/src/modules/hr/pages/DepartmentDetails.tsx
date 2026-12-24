import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import EmployeeStatusBadge from '../components/EmployeeStatusBadge';
import DepartmentStatusBadge from '../components/DepartmentStatusBadge';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { getDepartmentEmployees, getDepartmentOverview, updateDepartmentStatus } from '../api/department.api';
import type { EmployeeRecord } from '../types/employee.types';
import type { DepartmentOverview } from '../types/department.types';

const pageSize = 10;

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

function displayDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

export default function DepartmentDetails({ departmentId }: { departmentId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<DepartmentOverview | null>(null);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError(null);
    }
    try {
      const token = await accessToken();
      const [departmentOverview, directory] = await Promise.all([
        getDepartmentOverview(token, departmentId),
        getDepartmentEmployees(token, departmentId, {
          page,
          pageSize,
          sortBy: 'lastName',
          sortOrder: 'asc',
        }),
      ]);
      setOverview(departmentOverview);
      setEmployees(directory.data);
      setTotalEmployees(directory.pagination.total);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load department details.');
    } finally {
      setLoading(false);
    }
  }, [departmentId, page]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await accessToken();
        const [departmentOverview, directory] = await Promise.all([
          getDepartmentOverview(token, departmentId),
          getDepartmentEmployees(token, departmentId, {
            page,
            pageSize,
            sortBy: 'lastName',
            sortOrder: 'asc',
          }),
        ]);
        if (!active) return;
        setOverview(departmentOverview);
        setEmployees(directory.data);
        setTotalEmployees(directory.pagination.total);
        setError(null);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load department details.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [departmentId, page]);

  const changeStatus = async () => {
    if (!overview) return;
    const department = overview.department;
    const status = department.isActive ? 'INACTIVE' : 'ACTIVE';
    const action = department.isActive ? 'deactivate' : 'reactivate';
    const warning = department.isActive && overview.statistics.activeEmployees > 0
      ? ` ${overview.statistics.activeEmployees} active employee(s) must be transferred or deactivated first.`
      : '';
    if (!window.confirm(`Are you sure you want to ${action} ${department.name}?${warning}`)) return;
    try {
      await updateDepartmentStatus(await accessToken(), department.id, status);
      setToast({ type: 'success', message: `${department.name} ${status === 'ACTIVE' ? 'reactivated' : 'deactivated'}.` });
      await load(false);
    } catch (statusError) {
      setToast({ type: 'error', message: statusError instanceof Error ? statusError.message : 'Unable to update department status.' });
    }
  };

  const locationToast = (location.state as { toast?: string } | null)?.toast;
  const displayedToast = toast ?? (locationToast ? { type: 'success' as const, message: locationToast } : null);
  const dismissToast = useCallback(() => {
    setToast(null);
    if (locationToast) navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, locationToast, navigate]);

  if (loading && !overview) return <LoadingSkeleton />;
  if (error && !overview) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!overview) return <EmptyState title="Department not found" message="This department is unavailable." />;

  const { department, statistics, employmentTypeDistribution } = overview;
  return (
    <section className="employee-page">
      <HRToast toast={displayedToast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div>
          <span>Department profile</span>
          <h2>{department.name}</h2>
          <p>{department.code} · Created {displayDate(department.createdAt)}</p>
        </div>
        <div className="employee-page-actions">
          <DepartmentStatusBadge status={department.isActive ? 'ACTIVE' : 'INACTIVE'} />
          <button className="employee-secondary-button" type="button" onClick={() => void changeStatus()}>
            {department.isActive ? 'Deactivate' : 'Reactivate'}
          </button>
          <Link className="employee-primary-button" to={`/dashboard/hr/departments/${department.id}/edit`}>Edit department</Link>
        </div>
      </div>
      {error && <ErrorState message={error} onRetry={() => void load()} />}

      <div className="dashboard-stat-grid department-stat-grid">
        <article className="dashboard-stat-card"><div className="dashboard-stat-icon">Σ</div><div><span>Total employees</span><strong>{statistics.totalEmployees}</strong></div></article>
        <article className="dashboard-stat-card"><div className="dashboard-stat-icon">✓</div><div><span>Active employees</span><strong>{statistics.activeEmployees}</strong></div></article>
        <article className="dashboard-stat-card dashboard-stat-amber"><div className="dashboard-stat-icon">—</div><div><span>Inactive employees</span><strong>{statistics.inactiveEmployees}</strong></div></article>
        <article className="dashboard-stat-card dashboard-stat-blue"><div className="dashboard-stat-icon">◷</div><div><span>Employees on leave</span><strong>{statistics.employeesOnLeave}</strong></div></article>
      </div>

      <div className="employee-profile-grid department-profile-grid">
        <article className="dashboard-card employee-profile-card">
          <header><h3>Department information</h3></header>
          <dl>
            <div><dt>Code</dt><dd>{department.code}</dd></div>
            <div><dt>Name</dt><dd>{department.name}</dd></div>
            <div><dt>Description</dt><dd>{department.description || 'Not provided'}</dd></div>
            <div><dt>Department head</dt><dd>{department.headEmployee ? `${department.headEmployee.firstName} ${department.headEmployee.lastName} (${department.headEmployee.employeeCode})` : 'Not assigned'}</dd></div>
            <div><dt>Status</dt><dd><DepartmentStatusBadge status={department.isActive ? 'ACTIVE' : 'INACTIVE'} /></dd></div>
          </dl>
        </article>
        <article className="dashboard-card employee-profile-card">
          <header><h3>Employment type distribution</h3><p>Current department records from the database.</p></header>
          {employmentTypeDistribution.length === 0 ? (
            <EmptyState title="No employees yet" message="Distribution will appear when employees are assigned." />
          ) : (
            <dl>
              {employmentTypeDistribution.map((item) => (
                <div key={item.employmentType}><dt>{item.employmentType.replace('_', ' ')}</dt><dd>{item.count}</dd></div>
              ))}
            </dl>
          )}
        </article>
      </div>

      <section className="dashboard-card employee-directory-card department-employee-directory">
        <header className="employee-directory-header">
          <div><h3>Assigned employees</h3><p>{totalEmployees} employee{totalEmployees === 1 ? '' : 's'} · Use Edit to transfer an employee to another department.</p></div>
        </header>
        {loading ? <LoadingSkeleton /> : employees.length === 0 ? (
          <EmptyState title="No assigned employees" message="Employees assigned to this department will appear here." />
        ) : (
          <div className="employee-table-wrap">
            <table className="employee-table department-employee-table">
              <thead><tr><th>Employee ID</th><th>Name</th><th>Email</th><th>Designation</th><th>Employment type</th><th>Status</th><th>Manage</th></tr></thead>
              <tbody>
                {employees.map((employee) => (
                  <tr key={employee.id}>
                    <td><strong>{employee.employeeCode}</strong></td>
                    <td>{employee.firstName} {employee.lastName}</td>
                    <td>{employee.email}</td>
                    <td>{employee.designation}</td>
                    <td>{employee.employmentType.replace('_', ' ')}</td>
                    <td><EmployeeStatusBadge status={employee.employmentStatus} /></td>
                    <td><Link className="department-name-link" to={`/dashboard/hr/employees/${employee.id}/edit`}>Manage</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <footer className="employee-pagination">
          <span>Page {Math.ceil(totalEmployees / pageSize) ? page : 0} of {Math.ceil(totalEmployees / pageSize)}</span>
          <div>
            <button type="button" disabled={loading || page <= 1} onClick={() => { setLoading(true); setPage((current) => current - 1); }}>Previous</button>
            <button type="button" disabled={loading || page >= Math.ceil(totalEmployees / pageSize)} onClick={() => { setLoading(true); setPage((current) => current + 1); }}>Next</button>
          </div>
        </footer>
      </section>
    </section>
  );
}
