import { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import DepartmentForm from '../components/DepartmentForm';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { createDepartment } from '../api/department.api';
import type { DepartmentInput } from '../types/department.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function DepartmentCreate() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const submit = async (input: DepartmentInput) => {
    setSubmitting(true);
    try {
      await createDepartment(await accessToken(), input);
      navigate('/dashboard/hr/departments', { state: { toast: 'Department created successfully.' } });
    } catch (submitError) {
      setToast({ type: 'error', message: submitError instanceof Error ? submitError.message : 'Unable to create department.' });
    } finally {
      setSubmitting(false);
    }
  };

  const dismissToast = useCallback(() => setToast(null), []);
  return (
    <section className="employee-page">
      <HRToast toast={toast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Department management</span><h2>Add department</h2><p>Create a department and assign its head after employees have been assigned.</p></div>
        <Link className="employee-secondary-button" to="/dashboard/hr/departments">Back to departments</Link>
      </div>
      <DepartmentForm submitting={submitting} eligibleHeads={[]} onSubmit={(input) => void submit(input)} />
    </section>
  );
}
