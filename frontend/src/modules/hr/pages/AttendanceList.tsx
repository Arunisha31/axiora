import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { getEmployeeDepartments } from '../api/employee.api';
import {
  bulkAttendance,
  checkIn,
  checkOut,
  getAttendance,
} from '../api/attendance.api';
import AttendanceFilters from '../components/AttendanceFilters';
import AttendanceTable from '../components/AttendanceTable';
import BulkAttendanceForm from '../components/BulkAttendanceForm';
import HRToast, { type ToastMessage } from '../components/HRToast';
import type { EmployeeDepartment } from '../types/employee.types';
import type { AttendanceListQuery, AttendanceListResponse, AttendanceSortField, AttendanceDirectoryRow } from '../types/attendance.types';

const initialQuery: AttendanceListQuery = {
  page: 1,
  pageSize: 10,
  sortBy: 'employeeCode',
  sortOrder: 'asc',
};

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function AttendanceList() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState<AttendanceListQuery>(initialQuery);
  const [result, setResult] = useState<AttendanceListResponse | null>(null);
  const [departments, setDepartments] = useState<EmployeeDepartment[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingAll, setLoadingAll] = useState(false);
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError(null);
    }
    try {
      const token = await accessToken();
      const [next, departmentOptions] = await Promise.all([
        getAttendance(token, query),
        departments.length ? Promise.resolve(null) : getEmployeeDepartments(token),
      ]);
      setResult(next);
      if (departmentOptions) setDepartments(departmentOptions);
      if (!query.date) setQuery((current) => ({ ...current, date: next.date }));
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load daily attendance.');
    } finally {
      setLoading(false);
    }
  }, [departments.length, query]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await accessToken();
        const [next, departmentOptions] = await Promise.all([
          getAttendance(token, query),
          departments.length ? Promise.resolve(null) : getEmployeeDepartments(token),
        ]);
        if (!active) return;
        setResult(next);
        if (departmentOptions) setDepartments(departmentOptions);
        if (!query.date) setQuery((current) => ({ ...current, date: next.date }));
        setError(null);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load daily attendance.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [departments.length, query]);

  const updateFilters = (changes: Partial<Pick<AttendanceListQuery, 'date' | 'search' | 'departmentId' | 'status'>>) => {
    setSelectedIds([]);
    setLoading(true);
    setError(null);
    setQuery((current) => ({ ...current, ...changes, page: 1 }));
  };
  const sort = (field: AttendanceSortField) => {
    setLoading(true);
    setQuery((current) => ({
      ...current,
      page: 1,
      sortBy: field,
      sortOrder: current.sortBy === field && current.sortOrder === 'asc' ? 'desc' : 'asc',
    }));
  };
  const toggleSelection = (employeeId: string, selected: boolean) => {
    setSelectedIds((current) => selected
      ? current.includes(employeeId) ? current : [...current, employeeId]
      : current.filter((id) => id !== employeeId));
  };

  const selectAllMatching = async () => {
    if (!result) return;
    if (result.pagination.total > 1000) {
      setToast({ type: 'error', message: 'Bulk attendance is limited to 1,000 employees at a time. Narrow the filters and try again.' });
      return;
    }
    setLoadingAll(true);
    try {
      const token = await accessToken();
      const firstPage = await getAttendance(token, { ...query, page: 1, pageSize: 100 });
      const allRows = [...firstPage.data];
      for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
        const next = await getAttendance(token, { ...query, page, pageSize: 100 });
        allRows.push(...next.data);
      }
      setSelectedIds(allRows.map((row) => row.employee.id));
    } catch (selectError) {
      setToast({ type: 'error', message: selectError instanceof Error ? selectError.message : 'Unable to select all matching employees.' });
    } finally {
      setLoadingAll(false);
    }
  };

  const performAction = async (row: AttendanceDirectoryRow) => {
    try {
      const token = await accessToken();
      if (row.openAttendance) {
        await checkOut(token, row.employee.id);
        setToast({ type: 'success', message: `Checked out ${row.employee.firstName} ${row.employee.lastName}.` });
      } else if (row.status === 'NOT_MARKED') {
        await checkIn(token, row.employee.id);
        setToast({ type: 'success', message: `Checked in ${row.employee.firstName} ${row.employee.lastName}.` });
      } else {
        throw new Error('Use attendance correction to update a record that is already marked.');
      }
      await load(false);
    } catch (actionError) {
      setToast({ type: 'error', message: actionError instanceof Error ? actionError.message : 'Unable to record attendance action.' });
    }
  };

  const submitBulk = async (input: Parameters<typeof bulkAttendance>[1]) => {
    setSubmittingBulk(true);
    try {
      const response = await bulkAttendance(await accessToken(), input);
      setToast({ type: 'success', message: `Attendance marked for ${response.created} employees.` });
      setSelectedIds([]);
      setBulkOpen(false);
      await load(false);
    } catch (bulkError) {
      setToast({ type: 'error', message: bulkError instanceof Error ? bulkError.message : 'Unable to submit bulk attendance.' });
    } finally {
      setSubmittingBulk(false);
    }
  };

  const locationToast = (location.state as { toast?: string } | null)?.toast;
  const displayedToast = toast ?? (locationToast ? { type: 'success' as const, message: locationToast } : null);
  const dismissToast = useCallback(() => {
    setToast(null);
    if (locationToast) navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, locationToast, navigate]);

  if (loading && !result) return <LoadingSkeleton />;
  if (error && !result) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!result) return <EmptyState title="No attendance data" message="The daily attendance directory is unavailable." />;

  return (
    <section className="employee-page attendance-page">
      <HRToast toast={displayedToast} onDismiss={dismissToast} />
      {bulkOpen && (
        <BulkAttendanceForm
          employeeIds={selectedIds}
          date={result.date}
          submitting={submittingBulk}
          onCancel={() => setBulkOpen(false)}
          onSubmit={(input) => void submitBulk(input)}
        />
      )}
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Attendance management</span><h2>Daily attendance</h2><p>Review marked records and employees not yet marked for the selected date.</p></div>
        <div className="employee-page-actions">
          <Link className="employee-secondary-button" to="/dashboard/hr/attendance/overview">Overview</Link>
          <Link className="employee-primary-button" to={`/dashboard/hr/attendance/mark?date=${encodeURIComponent(result.date)}`}>Mark attendance</Link>
        </div>
      </div>
      <section className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div><h3>Daily employee roster</h3><p>{result.pagination.total} eligible employees · {result.date} ({result.timeZone})</p></div>
          <AttendanceFilters query={query} departments={departments} onChange={updateFilters} />
        </header>
        <div className="attendance-selection-actions">
          <button type="button" className="employee-secondary-button" disabled={loadingAll || !result.pagination.total} onClick={() => void selectAllMatching()}>
            {loadingAll ? 'Selecting…' : `Select all ${result.pagination.total} matching`}
          </button>
          <button type="button" className="employee-secondary-button" disabled={!selectedIds.length} onClick={() => setSelectedIds([])}>Clear selection</button>
          <button type="button" className="employee-primary-button" disabled={!selectedIds.length} onClick={() => setBulkOpen(true)}>Bulk attendance ({selectedIds.length})</button>
        </div>
        {error && <p className="employee-inline-error" role="alert">{error}</p>}
        {loading ? <LoadingSkeleton /> : result.data.length === 0 ? (
          <EmptyState title="No eligible employees" message="No employees match the selected date and filters." />
        ) : (
          <AttendanceTable
            rows={result.data}
            date={result.date}
            timeZone={result.timeZone}
            sortBy={query.sortBy}
            sortOrder={query.sortOrder}
            selectedIds={selectedIds}
            onSort={sort}
            onSelectionChange={toggleSelection}
            onAction={(row) => void performAction(row)}
          />
        )}
        <footer className="employee-pagination">
          <label>Rows per page<select value={query.pageSize} onChange={(event) => setQuery((current) => ({ ...current, pageSize: Number(event.target.value), page: 1 }))}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label>
          <span>Page {result.pagination.totalPages ? result.pagination.page : 0} of {result.pagination.totalPages}</span>
          <div>
            <button type="button" disabled={loading || query.page <= 1} onClick={() => { setLoading(true); setQuery((current) => ({ ...current, page: current.page - 1 })); }}>Previous</button>
            <button type="button" disabled={loading || query.page >= result.pagination.totalPages} onClick={() => { setLoading(true); setQuery((current) => ({ ...current, page: current.page + 1 })); }}>Next</button>
          </div>
        </footer>
      </section>
    </section>
  );
}
