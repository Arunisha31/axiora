import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import EmployeeForm from '../components/EmployeeForm';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { employeeCodeExists, getEmployee, getEmployeeDepartments, updateEmployee } from '../api/employee.api';
import type { EmployeeDepartment, EmployeeInput, EmployeeRecord } from '../types/employee.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function EmployeeEdit({ employeeId }: { employeeId: string }) {
  const navigate = useNavigate();
  const [employee, setEmployee] = useState<EmployeeRecord | null>(null);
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
        const [record, departmentOptions] = await Promise.all([
          getEmployee(token, employeeId),
          getEmployeeDepartments(token),
        ]);
        if (active) {
          setEmployee(record);
          setDepartments(departmentOptions);
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load employee.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [employeeId]);

  const submit = async (values: EmployeeInput) => {
    setSubmitting(true);
    setError(null);
    try {
      const token = await accessToken();
      if (await employeeCodeExists(token, values.employeeCode, employeeId)) {
        setToast({ type: 'error', message: 'An employee with this employee code already exists.' });
        return;
      }
      await updateEmployee(token, employeeId, values);
      navigate(`/dashboard/hr/employees/${employeeId}`, { state: { toast: 'Employee updated successfully.' } });
    } catch (submitError) {
      setToast({ type: 'error', message: submitError instanceof Error ? submitError.message : 'Unable to update employee.' });
    } finally {
      setSubmitting(false);
    }
  };
  const dismissToast = useCallback(() => setToast(null), []);

  if (loading) return <LoadingSkeleton />;
  if (error && !employee) return <ErrorState message={error} />;
  if (!employee) return <ErrorState message="Employee not found." />;

  return (
    <section className="employee-page">
      <HRToast toast={toast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Employee management</span><h2>Edit {employee.firstName} {employee.lastName}</h2><p>Update this employee’s personal and employment information.</p></div>
        <Link className="employee-secondary-button" to={`/dashboard/hr/employees/${employeeId}`}>Cancel</Link>
      </div>
      {error && <ErrorState message={error} />}
      <EmployeeForm employee={employee} departments={departments} submitting={submitting} submitLabel="Save changes" onSubmit={(values) => void submit(values)} />
    </section>
  );
}
