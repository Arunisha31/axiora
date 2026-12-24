import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { getEmployeeDepartments } from '../api/employee.api';
import { cancelLeave, getLeaves, getLeaveTypes, rejectLeave } from '../api/leave.api';
import HRToast, { type ToastMessage } from '../components/HRToast';
import LeaveStatusBadge from '../components/LeaveStatusBadge';
import type { LeaveQuery, LeaveRequest, LeaveStatus, LeaveType } from '../types/leave.types';
import type { EmployeeDepartment } from '../types/employee.types';
import { formatLeaveDate, leaveAccessToken } from '../leave.ui';

const initialQuery: LeaveQuery = { page: 1, pageSize: 10, sortBy: 'requestedAt', sortOrder: 'desc' };

export default function LeaveRequestList() {
  const [query, setQuery] = useState<LeaveQuery>(initialQuery);
  const [rows, setRows] = useState<LeaveRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [departments, setDepartments] = useState<EmployeeDepartment[]>([]);
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const access = await leaveAccessToken();
      const [result, deptOptions, leaveTypes] = await Promise.all([
        getLeaves(access, query),
        departments.length ? Promise.resolve(departments) : getEmployeeDepartments(access),
        types.length ? Promise.resolve(types) : getLeaveTypes(access, true),
      ]);
      setRows(result.data);
      setTotal(result.pagination.total);
      setPages(result.pagination.totalPages);
      setDepartments(deptOptions);
      setTypes(leaveTypes);
    } catch (value) { setError(value instanceof Error ? value.message : 'Unable to load leave requests.'); }
    finally { setLoading(false); }
  }, [departments, query, types]);
  useEffect(() => { void load(); }, [load]);

  const updateQuery = (changes: Partial<LeaveQuery>) => setQuery((current) => ({ ...current, ...changes, page: 1 }));
  const doAction = async (leave: LeaveRequest, action: 'reject' | 'cancel') => {
    const reason = window.prompt(action === 'reject' ? 'Reason for rejection (required):' : 'Reason for cancellation (required):')?.trim();
    if (!reason) return;
    try {
      const access = await leaveAccessToken();
      if (action === 'reject') await rejectLeave(access, leave.id, reason);
      else await cancelLeave(access, leave.id, reason);
      setToast({ type: 'success', message: `Leave request ${action === 'reject' ? 'rejected' : 'cancelled'}.` });
      await load();
    } catch (value) { setToast({ type: 'error', message: value instanceof Error ? value.message : 'Unable to update request.' }); }
  };

  if (loading && !rows.length) return <LoadingSkeleton />;
  if (error && !rows.length) return <ErrorState message={error} onRetry={() => void load()} />;
  return (
    <section className="leave-page">
      <HRToast toast={toast} onDismiss={() => setToast(null)} />
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Leave management</span><h2>Leave requests</h2><p>{total} requests · filter, review and decide requests.</p></div>
        <Link className="employee-primary-button" to="/dashboard/hr/leaves/apply">Apply leave</Link>
      </div>
      <article className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div><h3>Request directory</h3></div>
          <div className="employee-filters leave-filters">
            <label>Employee search<input value={query.search ?? ''} onChange={(event) => updateQuery({ search: event.target.value })} placeholder="Name, code or email" /></label>
            <label>Department<select value={query.departmentId ?? ''} onChange={(event) => updateQuery({ departmentId: event.target.value || undefined })}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
            <label>Leave type<select value={query.leaveTypeId ?? ''} onChange={(event) => updateQuery({ leaveTypeId: event.target.value || undefined })}><option value="">All types</option>{types.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></label>
            <label>Status<select value={query.status ?? ''} onChange={(event) => updateQuery({ status: (event.target.value || undefined) as LeaveStatus | undefined })}><option value="">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="CANCELLED">Cancelled</option></select></label>
            <label>From date<input type="date" value={query.fromDate ?? ''} onChange={(event) => updateQuery({ fromDate: event.target.value || undefined })} /></label>
            <label>To date<input type="date" value={query.toDate ?? ''} onChange={(event) => updateQuery({ toDate: event.target.value || undefined })} /></label>
            <label>Sort by<select value={query.sortBy} onChange={(event) => updateQuery({ sortBy: event.target.value as LeaveQuery['sortBy'] })}><option value="requestedAt">Requested date</option><option value="startDate">Leave start</option><option value="employeeName">Employee</option><option value="status">Status</option></select></label>
            <label>Order<select value={query.sortOrder} onChange={(event) => updateQuery({ sortOrder: event.target.value as 'asc' | 'desc' })}><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>
          </div>
        </header>
        {error && <p className="employee-inline-error" role="alert">{error}</p>}
        {loading ? <LoadingSkeleton /> : rows.length ? <div className="hr-table-wrap"><table className="leave-table"><thead><tr><th>Request ID</th><th>Employee</th><th>Department</th><th>Leave type</th><th>Dates</th><th>Days</th><th>Status</th><th>Requested</th><th>Actions</th></tr></thead><tbody>
          {rows.map((leave) => <tr key={leave.id}>
            <td><Link to={`/dashboard/hr/leaves/${leave.id}`}>{leave.id.slice(0, 8).toUpperCase()}</Link></td>
            <td>{leave.employee.employeeCode} · {leave.employee.firstName} {leave.employee.lastName}</td>
            <td>{leave.department.name}</td><td>{leave.leaveType.name}</td>
            <td>{formatLeaveDate(leave.startDate)} – {formatLeaveDate(leave.endDate)}</td><td>{leave.requestedDays}</td><td><LeaveStatusBadge status={leave.status} /></td>
            <td>{formatLeaveDate(leave.createdAt)}</td>
            <td><div className="employee-actions"><Link to={`/dashboard/hr/leaves/${leave.id}`}>View</Link>{leave.status === 'PENDING' && <><button type="button" onClick={() => void doAction(leave, 'reject')}>Reject</button><Link to={`/dashboard/hr/leaves/${leave.id}`}>Approve</Link></>}{(leave.status === 'PENDING' || leave.status === 'APPROVED') && <button type="button" onClick={() => void doAction(leave, 'cancel')}>Cancel</button>}</div></td>
          </tr>)}
        </tbody></table></div> : <EmptyState title="No leave requests" message="No records match the selected filters." />}
        <footer className="employee-pagination"><label>Rows per page<select value={query.pageSize} onChange={(event) => setQuery((current) => ({ ...current, pageSize: Number(event.target.value), page: 1 }))}><option>10</option><option>25</option><option>50</option></select></label><span>Page {pages ? query.page : 0} of {pages} · {total} results</span><div><button type="button" disabled={loading || query.page <= 1} onClick={() => setQuery((current) => ({ ...current, page: current.page - 1 }))}>Previous</button><button type="button" disabled={loading || query.page >= pages} onClick={() => setQuery((current) => ({ ...current, page: current.page + 1 }))}>Next</button></div></footer>
      </article>
    </section>
  );
}
