import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import EmployeeForm from '../components/EmployeeForm';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { createEmployee, employeeCodeExists, getEmployeeDepartments } from '../api/employee.api';
import type { EmployeeDepartment, EmployeeInput } from '../types/employee.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function EmployeeCreate() {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState<EmployeeDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await accessToken();
        const values = await getEmployeeDepartments(token);
        if (active) setDepartments(values);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load departments.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const submit = async (values: EmployeeInput) => {
    setSubmitting(true);
    setError(null);
    try {
      const token = await accessToken();
      if (await employeeCodeExists(token, values.employeeCode)) {
        setToast({ type: 'error', message: 'An employee with this employee code already exists.' });
        return;
      }
      await createEmployee(token, values);
      navigate('/dashboard/hr/employees', { state: { toast: 'Employee created successfully.' } });
    } catch (submitError) {
      setToast({ type: 'error', message: submitError instanceof Error ? submitError.message : 'Unable to create employee.' });
    } finally {
      setSubmitting(false);
    }
  };
  const dismissToast = useCallback(() => setToast(null), []);

  return (
    <section className="employee-page">
      <HRToast toast={toast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Employee management</span><h2>Add employee</h2><p>Create a staff record without provisioning a Keycloak account.</p></div>
        <Link className="employee-secondary-button" to="/dashboard/hr/employees">Back to employees</Link>
      </div>
      {error && <ErrorState message={error} />}
      {loading ? <LoadingSkeleton /> : departments.filter((department) => department.isActive).length === 0 ? (
        <EmptyState title="No active departments" message="An active department is required before an employee can be added." />
      ) : (
        <EmployeeForm departments={departments} submitting={submitting} submitLabel="Create employee" onSubmit={(values) => void submit(values)} />
      )}
    </section>
  );
}
