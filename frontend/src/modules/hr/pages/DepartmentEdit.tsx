import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import DepartmentForm from '../components/DepartmentForm';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { getDepartment, getDepartmentEmployees, updateDepartment } from '../api/department.api';
import type { DepartmentInput, DepartmentRecord } from '../types/department.types';
import type { DepartmentEmployeeHead } from '../types/department.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function DepartmentEdit({ departmentId }: { departmentId: string }) {
  const navigate = useNavigate();
  const [department, setDepartment] = useState<DepartmentRecord | null>(null);
  const [eligibleHeads, setEligibleHeads] = useState<DepartmentEmployeeHead[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await accessToken();
        const [record, employees] = await Promise.all([
          getDepartment(token, departmentId),
          getDepartmentEmployees(token, departmentId, {
            page: 1, pageSize: 100, status: 'ACTIVE', sortBy: 'lastName', sortOrder: 'asc',
          }),
        ]);
        if (active) {
          setDepartment(record);
          const eligible = employees.data.map(({ id, employeeCode, firstName, lastName }) => ({
            id, employeeCode, firstName, lastName,
          }));
          if (record.headEmployee && !eligible.some((employee) => employee.id === record.headEmployeeId)) {
            eligible.unshift(record.headEmployee);
          }
          setEligibleHeads(eligible);
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load department.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [departmentId]);

  const submit = async (input: DepartmentInput) => {
    setSubmitting(true);
    setError(null);
    try {
      await updateDepartment(await accessToken(), departmentId, input);
      navigate(`/dashboard/hr/departments/${departmentId}`, { state: { toast: 'Department updated successfully.' } });
    } catch (submitError) {
      setToast({ type: 'error', message: submitError instanceof Error ? submitError.message : 'Unable to update department.' });
    } finally {
      setSubmitting(false);
    }
  };
  const dismissToast = useCallback(() => setToast(null), []);

  if (loading) return <LoadingSkeleton />;
  if (error && !department) return <ErrorState message={error} />;
  if (!department) return <ErrorState message="Department not found." />;

  return (
    <section className="employee-page">
      <HRToast toast={toast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Department management</span><h2>Edit {department.name}</h2><p>Update department details and assign an eligible active employee as head.</p></div>
        <Link className="employee-secondary-button" to={`/dashboard/hr/departments/${departmentId}`}>Cancel</Link>
      </div>
      {error && <ErrorState message={error} />}
      <DepartmentForm
        department={department}
        eligibleHeads={eligibleHeads}
        submitting={submitting}
        onSubmit={(input) => void submit(input)}
      />
    </section>
  );
}
