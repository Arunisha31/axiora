import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '../../../components/dashboard/DashboardStates';
import HRToast, { type ToastMessage } from '../components/HRToast';
import LeaveRequestForm from '../components/LeaveRequestForm';
import { createLeave } from '../api/leave.api';
import { leaveAccessToken } from '../leave.ui';
import type { LeaveRequestInput } from '../types/leave.types';

export default function LeaveRequestCreate() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [failed, setFailed] = useState(false);
  const submit = async (input: LeaveRequestInput) => {
    setSubmitting(true);
    setFailed(false);
    try {
      const request = await createLeave(await leaveAccessToken(), input);
      navigate(`/dashboard/hr/leaves/${request.id}`, { state: { toast: 'Leave request submitted for approval.' } });
    } catch (error) {
      setFailed(true);
      setToast({ type: 'error', message: error instanceof Error ? error.message : 'Unable to submit leave request.' });
    } finally { setSubmitting(false); }
  };
  return (
    <section className="leave-page">
      <HRToast toast={toast} onDismiss={() => setToast(null)} />
      <div className="dashboard-welcome"><div><span>Leave management</span><h2>Apply leave</h2><p>Create a request on behalf of an employee.</p></div><Link className="employee-secondary-button" to="/dashboard/hr/leaves/requests">Back to requests</Link></div>
      {failed && <EmptyState title="Request not submitted" message="Review the error notification and correct the request." />}
      <LeaveRequestForm onSubmit={(input) => void submit(input)} submitting={submitting} />
    </section>
  );
}
