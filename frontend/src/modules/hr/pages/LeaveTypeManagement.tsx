import { useCallback, useEffect, useState } from 'react';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { createLeaveType, getLeaveTypes, setLeaveTypeActive, updateLeaveType } from '../api/leave.api';
import HRToast, { type ToastMessage } from '../components/HRToast';
import LeaveTypeForm from '../components/LeaveTypeForm';
import type { LeaveType, LeaveTypeInput } from '../types/leave.types';
import { leaveAccessToken } from '../leave.ui';

export default function LeaveTypeManagement() {
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [editing, setEditing] = useState<LeaveType | undefined>();
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setTypes(await getLeaveTypes(await leaveAccessToken(), true)); }
    catch (value) { setError(value instanceof Error ? value.message : 'Unable to load leave types.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async (input: LeaveTypeInput) => {
    setSubmitting(true);
    try {
      const access = await leaveAccessToken();
      if (editing) await updateLeaveType(access, editing.id, input);
      else await createLeaveType(access, input);
      setToast({ type: 'success', message: `Leave type ${editing ? 'updated' : 'created'}.` });
      setShowForm(false); setEditing(undefined); await load();
    } catch (value) { setToast({ type: 'error', message: value instanceof Error ? value.message : 'Unable to save leave type.' }); }
    finally { setSubmitting(false); }
  };
  const toggle = async (type: LeaveType) => {
    const action = type.isActive ? 'deactivate' : 'activate';
    if (!window.confirm(`${action[0].toUpperCase()}${action.slice(1)} ${type.name}? Historical requests will be retained.`)) return;
    try {
      await setLeaveTypeActive(await leaveAccessToken(), type.id, !type.isActive);
      setToast({ type: 'success', message: `Leave type ${action}d.` }); await load();
    } catch (value) { setToast({ type: 'error', message: value instanceof Error ? value.message : 'Unable to change leave type status.' }); }
  };
  if (loading && !types.length) return <LoadingSkeleton />;
  if (error && !types.length) return <ErrorState message={error} onRetry={() => void load()} />;
  return (
    <section className="leave-page">
      <HRToast toast={toast} onDismiss={() => setToast(null)} />
      <div className="dashboard-welcome employee-page-heading"><div><span>Leave management</span><h2>Leave types</h2><p>Configure policy values without hardcoded statutory allocations.</p></div><button className="employee-primary-button" type="button" onClick={() => { setEditing(undefined); setShowForm(true); }}>Create leave type</button></div>
      {showForm && <LeaveTypeForm key={editing?.id ?? 'new'} initial={editing} onCancel={() => { setShowForm(false); setEditing(undefined); }} onSubmit={(input) => void save(input)} submitting={submitting} />}
      <article className="dashboard-card hr-table-card"><header><h3>Configured types</h3></header>
        {error && <p className="employee-inline-error" role="alert">{error}</p>}
        {loading ? <LoadingSkeleton /> : types.length ? <div className="hr-table-wrap"><table className="leave-table"><thead><tr><th>Name</th><th>Code</th><th>Annual allocation</th><th>Paid</th><th>Half-day</th><th>Carry-forward</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {types.map((type) => <tr key={type.id}><td><span className="leave-type-dot" style={{ backgroundColor: type.color }} />{type.name}</td><td>{type.code}</td><td>{type.annualAllocationDays}</td><td>{type.isPaid ? 'Yes' : 'No'}</td><td>{type.allowHalfDay ? 'Yes' : 'No'}</td><td>{type.allowCarryForward ? `Yes · max ${type.maxCarryForwardDays}` : 'No'}</td><td>{type.isActive ? 'Active' : 'Inactive'}</td><td><div className="employee-actions"><button type="button" onClick={() => { setEditing(type); setShowForm(true); }}>Edit</button><button type="button" onClick={() => void toggle(type)}>{type.isActive ? 'Deactivate' : 'Activate'}</button></div></td></tr>)}
        </tbody></table></div> : <EmptyState title="No leave types" message="Add the organization's leave types and configure them." />}
      </article>
    </section>
  );
}
