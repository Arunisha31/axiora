import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { approveLeave, cancelLeave, getLeave, rejectLeave, resolveLeaveAttendanceConflict } from '../api/leave.api';
import HRToast, { type ToastMessage } from '../components/HRToast';
import LeaveStatusBadge from '../components/LeaveStatusBadge';
import type { LeaveRequest } from '../types/leave.types';
import { formatLeaveDate, leaveAccessToken } from '../leave.ui';

export default function LeaveRequestDetails({ id }: { id: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [leave, setLeave] = useState<LeaveRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setLeave(await getLeave(await leaveAccessToken(), id)); }
    catch (value) { setError(value instanceof Error ? value.message : 'Unable to load leave request.'); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  const perform = async (action: 'approve' | 'reject' | 'cancel') => {
    if (!leave) return;
    const reason = action === 'approve' ? '' : window.prompt(`${action === 'reject' ? 'Rejection' : 'Cancellation'} reason (required):`)?.trim();
    if (action !== 'approve' && !reason) return;
    if (action === 'approve' && !window.confirm('Approve this leave request?')) return;
    try {
      const access = await leaveAccessToken();
      const updated = action === 'approve' ? await approveLeave(access, id) : action === 'reject'
        ? await rejectLeave(access, id, reason as string)
        : await cancelLeave(access, id, reason as string);
      setLeave(updated);
      setToast({ type: 'success', message: `Request ${action === 'approve' ? 'approved' : `${action}ed`}.` });
    } catch (value) { setToast({ type: 'error', message: value instanceof Error ? value.message : 'Unable to update leave request.' }); }
  };

  const resolveConflict = async (date: string, resolution: 'KEEP_EXISTING' | 'LINK_AS_LEAVE') => {
    const reason = window.prompt('Resolution reason (required):')?.trim();
    if (!reason) return;
    try {
      const updated = await resolveLeaveAttendanceConflict(await leaveAccessToken(), id, date.slice(0, 10), { resolution, reason });
      setLeave(updated);
      setToast({ type: 'success', message: 'Attendance conflict resolved.' });
    } catch (value) { setToast({ type: 'error', message: value instanceof Error ? value.message : 'Unable to resolve conflict.' }); }
  };

  const locationToast = (location.state as { toast?: string } | null)?.toast;
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!leave) return <EmptyState title="Request not found" message="This leave request is unavailable." />;
  return (
    <section className="leave-page">
      <HRToast toast={toast ?? (locationToast ? { type: 'success', message: locationToast } : null)} onDismiss={() => {
        setToast(null);
        if (locationToast) navigate(location.pathname, { replace: true, state: null });
      }} />
      <div className="dashboard-welcome employee-page-heading"><div><span>Leave request</span><h2>{leave.employee.firstName} {leave.employee.lastName}</h2><p>{leave.id} · <LeaveStatusBadge status={leave.status} /></p></div><Link className="employee-secondary-button" to="/dashboard/hr/leaves/requests">Back to requests</Link></div>
      <div className="employee-profile-grid">
        <article className="dashboard-card employee-profile-card"><header><h3>Request details</h3></header><dl>
          <div><dt>Employee</dt><dd>{leave.employee.employeeCode} · {leave.employee.firstName} {leave.employee.lastName}</dd></div>
          <div><dt>Department</dt><dd>{leave.department.name}</dd></div>
          <div><dt>Leave type</dt><dd>{leave.leaveType.name} ({leave.leaveType.code}) · {leave.isPaid ? 'Paid' : 'Unpaid'}</dd></div>
          <div><dt>Dates</dt><dd>{formatLeaveDate(leave.startDate)} – {formatLeaveDate(leave.endDate)}</dd></div>
          <div><dt>Duration</dt><dd>{leave.requestedDays} day(s){leave.isHalfDay ? ` · ${leave.halfDaySession === 'FIRST_HALF' ? 'First' : 'Second'} half` : ''}</dd></div>
          <div><dt>Reason</dt><dd>{leave.reason}</dd></div><div><dt>Remarks</dt><dd>{leave.remarks || '—'}</dd></div>
          <div><dt>Decision</dt><dd>{leave.approvalRemarks || leave.rejectionReason || leave.cancellationReason || '—'}</dd></div>
        </dl></article>
        <article className="dashboard-card employee-profile-card"><header><h3>Workflow actions</h3></header><div className="leave-action-panel">
          {leave.status === 'PENDING' && <><button className="employee-primary-button" type="button" onClick={() => void perform('approve')}>Approve request</button><button className="employee-secondary-button" type="button" onClick={() => void perform('reject')}>Reject with reason</button></>}
          {(leave.status === 'PENDING' || leave.status === 'APPROVED') && <button className="employee-secondary-button" type="button" onClick={() => void perform('cancel')}>Cancel with reason</button>}
          {leave.status !== 'PENDING' && leave.status !== 'APPROVED' && <p>No further workflow actions are available.</p>}
        </div></article>
      </div>
      {!!leave.reconciliations?.length && <article className="dashboard-card hr-table-card leave-conflicts"><header><h3>Attendance reconciliation</h3><p>Existing attendance is never overwritten automatically.</p></header><div className="hr-table-wrap"><table className="leave-table"><thead><tr><th>Date</th><th>Reconciliation</th><th>Existing attendance</th><th>Resolution</th></tr></thead><tbody>
        {leave.reconciliations.map((entry) => <tr key={entry.attendanceDate}><td>{formatLeaveDate(entry.attendanceDate)}</td><td>{entry.status}</td><td>{entry.attendance?.status ?? '—'}</td><td>{entry.status === 'CONFLICT' && <div className="employee-actions"><button type="button" onClick={() => void resolveConflict(entry.attendanceDate, 'KEEP_EXISTING')}>Keep existing</button><button type="button" onClick={() => void resolveConflict(entry.attendanceDate, 'LINK_AS_LEAVE')}>Link ON_LEAVE</button></div>}</td></tr>)}
      </tbody></table></div></article>}
    </section>
  );
}
