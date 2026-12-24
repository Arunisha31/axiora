import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import DepartmentFilters from '../components/DepartmentFilters';
import DepartmentTable from '../components/DepartmentTable';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { getDepartments, updateDepartmentStatus } from '../api/department.api';
import type {
  DepartmentListQuery,
  DepartmentListResponse,
  DepartmentRecord,
  DepartmentSortField,
} from '../types/department.types';

const initialQuery: DepartmentListQuery = {
  page: 1,
  pageSize: 10,
  sortBy: 'name',
  sortOrder: 'asc',
};

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function DepartmentList() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState<DepartmentListQuery>(initialQuery);
  const [result, setResult] = useState<DepartmentListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError(null);
    }
    try {
      const next = await getDepartments(await accessToken(), query);
      setResult(next);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load departments.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const next = await getDepartments(await accessToken(), query);
        if (!active) return;
        setResult(next);
        setError(null);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load departments.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [query]);

  const updateFilters = (filters: Partial<Pick<DepartmentListQuery, 'search' | 'status'>>) => {
    setLoading(true);
    setError(null);
    setQuery((current) => ({ ...current, ...filters, page: 1 }));
  };
  const sort = (field: DepartmentSortField) => {
    setLoading(true);
    setError(null);
    setQuery((current) => ({
      ...current,
      page: 1,
      sortBy: field,
      sortOrder: current.sortBy === field && current.sortOrder === 'asc' ? 'desc' : 'asc',
    }));
  };
  const changeStatus = async (department: DepartmentRecord) => {
    const status = department.isActive ? 'INACTIVE' : 'ACTIVE';
    const action = department.isActive ? 'deactivate' : 'reactivate';
    const warning = department.isActive && (department.activeEmployees ?? 0) > 0
      ? ` ${department.activeEmployees} active employee(s) must be transferred or deactivated first.`
      : '';
    if (!window.confirm(`Are you sure you want to ${action} ${department.name}?${warning}`)) return;
    try {
      await updateDepartmentStatus(await accessToken(), department.id, status);
      setToast({ type: 'success', message: `${department.name} ${status === 'ACTIVE' ? 'reactivated' : 'deactivated'}.` });
      await load(false);
    } catch (statusError) {
      setToast({ type: 'error', message: statusError instanceof Error ? statusError.message : 'Unable to update department status.' });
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
  if (!result) return <EmptyState title="No department data" message="The department directory is unavailable." />;

  return (
    <section className="employee-page">
      <HRToast toast={displayedToast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Human Resources</span><h2>Department management</h2><p>Manage departments, leadership and workforce distribution.</p></div>
        <Link className="employee-primary-button" to="/dashboard/hr/departments/add">Add department</Link>
      </div>
      <section className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div><h3>All departments</h3><p>{result.pagination.total} department{result.pagination.total === 1 ? '' : 's'}</p></div>
          <DepartmentFilters filters={query} onChange={updateFilters} />
        </header>
        {error && <p className="employee-inline-error" role="alert">{error}</p>}
        {loading ? <LoadingSkeleton /> : result.data.length === 0 ? (
          <EmptyState title="No departments found" message="Try changing your search or status filter." />
        ) : (
          <DepartmentTable
            departments={result.data}
            sortBy={query.sortBy}
            sortOrder={query.sortOrder}
            onSort={sort}
            onStatusChange={(department) => void changeStatus(department)}
          />
        )}
        <footer className="employee-pagination">
          <label>Rows per page
            <select value={query.pageSize} onChange={(event) => setQuery((current) => ({ ...current, pageSize: Number(event.target.value), page: 1 }))}>
              <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option>
            </select>
          </label>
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
