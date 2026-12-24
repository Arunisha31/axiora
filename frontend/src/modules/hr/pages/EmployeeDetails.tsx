import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import EmployeeStatusBadge from '../components/EmployeeStatusBadge';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { getEmployee, updateEmployeeStatus } from '../api/employee.api';
import type { EmployeeRecord } from '../types/employee.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

async function fetchEmployeeRecord(employeeId: string): Promise<EmployeeRecord> {
  return getEmployee(await accessToken(), employeeId);
}

function displayDate(value: string | null) {
  if (!value) return 'Not provided';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

export default function EmployeeDetails({ employeeId }: { employeeId: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [employee, setEmployee] = useState<EmployeeRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const record = await fetchEmployeeRecord(employeeId);
      setEmployee(record);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load employee.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const record = await fetchEmployeeRecord(employeeId);
        if (!active) return;
        setEmployee(record);
        setError(null);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load employee.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [employeeId]);

  const locationToast = (location.state as { toast?: string } | null)?.toast;
  const displayedToast = toast ?? (locationToast ? { type: 'success' as const, message: locationToast } : null);
  const dismissToast = useCallback(() => {
    setToast(null);
    if (locationToast) navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, locationToast, navigate]);
  const changeStatus = async () => {
    if (!employee) return;
    const deactivate = employee.employmentStatus !== 'INACTIVE';
    const status = deactivate ? 'INACTIVE' : 'ACTIVE';
    const action = deactivate ? 'deactivate' : 'reactivate';
    if (!window.confirm(`Are you sure you want to ${action} ${employee.firstName} ${employee.lastName}?`)) return;
    try {
      const token = await accessToken();
      setEmployee(await updateEmployeeStatus(token, employee.id, status));
      setToast({
        type: 'success',
        message: `Employee ${deactivate ? 'deactivated' : 'reactivated'}.`,
      });
    } catch (statusError) {
      setToast({
        type: 'error',
        message: statusError instanceof Error ? statusError.message : 'Unable to update employee status.',
      });
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!employee) return <EmptyState title="Employee not found" message="This employee record is unavailable." />;

  return (
    <section className="employee-page">
      <HRToast toast={displayedToast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div>
          <span>Employee profile</span>
          <h2>
            {employee.firstName} {employee.lastName}
          </h2>
          <p>
            {employee.employeeCode} · {employee.designation}
          </p>
        </div>
        <div className="employee-page-actions">
          <Link className="employee-secondary-button" to={`/dashboard/hr/employees/${employee.id}/attendance`}>
            Attendance history
          </Link>
          <Link className="employee-secondary-button" to={`/dashboard/hr/employees/${employee.id}/leaves`}>
            Leave history
          </Link>
          <Link className="employee-secondary-button" to={`/dashboard/hr/employees/${employee.id}/shifts`}>
            Shift history
          </Link>
          <button className="employee-secondary-button" type="button" onClick={() => void changeStatus()}>
            {employee.employmentStatus === 'INACTIVE' ? 'Reactivate' : 'Deactivate'}
          </button>
          <Link className="employee-primary-button" to={`/dashboard/hr/employees/${employee.id}/edit`}>
            Edit employee
          </Link>
        </div>
      </div>
      <div className="employee-profile-grid">
        <article className="dashboard-card employee-profile-card">
          <header>
            <h3>Personal information</h3>
          </header>
          <dl>
            <div>
              <dt>Employee ID</dt>
              <dd>{employee.employeeCode}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{employee.email}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{employee.phone || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Date of birth</dt>
              <dd>{displayDate(employee.dateOfBirth)}</dd>
            </div>
            <div>
              <dt>Gender</dt>
              <dd>{employee.gender || 'Not provided'}</dd>
            </div>
            <div>
              <dt>Address</dt>
              <dd>{employee.address || 'Not provided'}</dd>
            </div>
          </dl>
        </article>
        <article className="dashboard-card employee-profile-card">
          <header>
            <h3>Employment information</h3>
          </header>
          <dl>
            <div>
              <dt>Department</dt>
              <dd>{employee.department.name}</dd>
            </div>
            <div>
              <dt>Designation</dt>
              <dd>{employee.designation}</dd>
            </div>
            <div>
              <dt>Employment type</dt>
              <dd>{employee.employmentType.replace('_', ' ')}</dd>
            </div>
            <div>
              <dt>Joining date</dt>
              <dd>{displayDate(employee.joiningDate)}</dd>
            </div>
            <div>
              <dt>Employment status</dt>
              <dd>
                <EmployeeStatusBadge status={employee.employmentStatus} />
              </dd>
            </div>
          </dl>
        </article>
      </div>
    </section>
  );
}
