import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { getEmployeeDepartments } from '../api/employee.api';
import { adjustLeaveBalance, getLeaveBalances, initializeLeaveBalances } from '../api/leave.api';
import HRToast, { type ToastMessage } from '../components/HRToast';
import type { LeaveBalance } from '../types/leave.types';
import type { EmployeeDepartment } from '../types/employee.types';
import { leaveAccessToken } from '../leave.ui';

const initialYear = new Date().getFullYear();

export default function LeaveBalanceManagement() {
  const [year, setYear] = useState(initialYear);
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [departments, setDepartments] = useState<EmployeeDepartment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [selected, setSelected] = useState<LeaveBalance | null>(null);
  const [field, setField] = useState<'allocatedDays' | 'carriedForwardDays' | 'usedDays'>('allocatedDays');
  const [direction, setDirection] = useState<'ADD' | 'SUBTRACT'>('ADD');
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const access = await leaveAccessToken();
      const [result, deptOptions] = await Promise.all([
        getLeaveBalances(access, { year, search, departmentId: departmentId || undefined, page, pageSize: 25 }),
        departments.length ? Promise.resolve(departments) : getEmployeeDepartments(access),
      ]);
      setBalances(result.data); setTotal(result.pagination.total); setPages(result.pagination.totalPages); setDepartments(deptOptions);
    } catch (value) { setError(value instanceof Error ? value.message : 'Unable to load leave balances.'); }
    finally { setLoading(false); }
  }, [departmentId, departments, page, search, year]);
  useEffect(() => { void load(); }, [load]);

  const initialize = async () => {
    if (!window.confirm(`Initialize balances for eligible employees in ${year}? Existing balances will not be overwritten.`)) return;
    setSubmitting(true);
    try {
      const result = await initializeLeaveBalances(await leaveAccessToken(), year);
      setToast({ type: 'success', message: `${result.created} balance(s) initialized; ${result.skipped} existing balance(s) unchanged.` });
      await load();
    } catch (value) { setToast({ type: 'error', message: value instanceof Error ? value.message : 'Unable to initialize balances.' }); }
    finally { setSubmitting(false); }
  };
  const submitAdjustment = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    try {
      await adjustLeaveBalance(await leaveAccessToken(), {
        employeeId: selected.employee.id, leaveTypeId: selected.leaveType.id, year,
        field, direction, days: Number(days), reason: reason.trim(),
      });
      setToast({ type: 'success', message: 'Leave balance adjustment recorded.' });
      setSelected(null); setDays(''); setReason('');
      await load();
    } catch (value) { setToast({ type: 'error', message: value instanceof Error ? value.message : 'Unable to adjust balance.' }); }
    finally { setSubmitting(false); }
  };

  if (loading && !balances.length) return <LoadingSkeleton />;
  if (error && !balances.length) return <ErrorState message={error} onRetry={() => void load()} />;
  return (
    <section className="leave-page">
      <HRToast toast={toast} onDismiss={() => setToast(null)} />
      <div className="dashboard-welcome employee-page-heading"><div><span>Leave management</span><h2>Leave balances</h2><p>Annual allocation, reservations, usage and available balance.</p></div><button className="employee-primary-button" type="button" disabled={submitting} onClick={() => void initialize()}>{submitting ? 'Working…' : `Initialize ${year} balances`}</button></div>
      <article className="dashboard-card employee-directory-card">
        <header className="employee-directory-header"><div><h3>Employee balances</h3><p>{total} balance records</p></div><div className="employee-filters leave-balance-filters">
          <label>Calendar year<input type="number" min="2000" max="2200" value={year} onChange={(event) => { setYear(Number(event.target.value)); setPage(1); }} /></label>
          <label>Employee search<input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Name or code" /></label>
          <label>Department<select value={departmentId} onChange={(event) => { setDepartmentId(event.target.value); setPage(1); }}><option value="">All departments</option>{departments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        </div></header>
        {error && <p className="employee-inline-error" role="alert">{error}</p>}
        {loading ? <LoadingSkeleton /> : balances.length ? <div className="hr-table-wrap"><table className="leave-table"><thead><tr><th>Employee</th><th>Department</th><th>Leave type</th><th>Allocated</th><th>Carry forward</th><th>Used</th><th>Pending</th><th>Available</th><th>Actions</th></tr></thead><tbody>
          {balances.map((balance) => <tr key={balance.id}><td>{balance.employee.employeeCode} · {balance.employee.firstName} {balance.employee.lastName}</td><td>{balance.employee.department.name}</td><td>{balance.leaveType.name}</td><td>{balance.allocatedDays}</td><td>{balance.carriedForwardDays}</td><td>{balance.usedDays}</td><td>{balance.pendingDays}</td><td><strong>{balance.availableDays}</strong></td><td><button className="employee-secondary-button" type="button" onClick={() => setSelected(balance)}>Adjust</button></td></tr>)}
        </tbody></table></div> : <EmptyState title="No balances initialized" message="Initialize annual balances. Existing allocations will not be overwritten." />}
        <footer className="employee-pagination"><span>Page {pages ? page : 0} of {pages}</span><div><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages || loading} onClick={() => setPage((value) => value + 1)}>Next</button></div></footer>
      </article>
      {selected && <form className="employee-form-section leave-adjustment" onSubmit={(event) => void submitAdjustment(event)}>
        <header><h3>Adjust balance</h3><p>{selected.employee.employeeCode} · {selected.employee.firstName} {selected.employee.lastName} — {selected.leaveType.name} ({year})</p></header>
        <div className="employee-form-grid">
          <label>Balance field<select value={field} onChange={(event) => setField(event.target.value as typeof field)}><option value="allocatedDays">Allocated days</option><option value="carriedForwardDays">Carried-forward days</option><option value="usedDays">Used days</option></select></label>
          <label>Adjustment<select value={direction} onChange={(event) => setDirection(event.target.value as typeof direction)}><option value="ADD">Add</option><option value="SUBTRACT">Subtract</option></select></label>
          <label>Days<input required type="number" min="0.01" max="365" step="0.01" value={days} onChange={(event) => setDays(event.target.value)} /></label>
          <label className="employee-form-wide">Reason<textarea required minLength={5} maxLength={1000} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        </div>
        <div className="employee-form-actions leave-form-actions"><button className="employee-secondary-button" type="button" onClick={() => setSelected(null)}>Cancel</button><button className="employee-primary-button" type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save adjustment'}</button></div>
      </form>}
    </section>
  );
}
