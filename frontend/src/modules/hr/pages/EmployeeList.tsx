import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import EmployeeFilters from '../components/EmployeeFilters';
import EmployeeTable from '../components/EmployeeTable';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { getEmployeeDepartments, getEmployees, updateEmployeeStatus } from '../api/employee.api';
import type { EmployeeDepartment, EmployeeListQuery, EmployeeListResponse, EmployeeRecord, EmployeeSortField } from '../types/employee.types';

const initialQuery: EmployeeListQuery = {
  page: 1,
  pageSize: 10,
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

async function fetchDirectory(query: EmployeeListQuery, includeDepartments: boolean) {
  const token = await accessToken();
  const [employees, departmentOptions] = await Promise.all([
    getEmployees(token, query),
    includeDepartments ? getEmployeeDepartments(token) : Promise.resolve(null),
  ]);
  return { employees, departmentOptions };
}

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function EmployeeList() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState<EmployeeListQuery>(initialQuery);
  const [result, setResult] = useState<EmployeeListResponse | null>(null);
  const [departments, setDepartments] = useState<EmployeeDepartment[]>([]);
  const departmentsLoaded = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) {
      setLoading(true);
      setError(null);
    }
    try {
      const { employees, departmentOptions } = await fetchDirectory(query, !departmentsLoaded.current);
      setResult(employees);
      if (departmentOptions) {
        setDepartments(departmentOptions);
        departmentsLoaded.current = true;
      }
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load employees.');
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { employees, departmentOptions } = await fetchDirectory(query, !departmentsLoaded.current);
        if (!active) return;
        setResult(employees);
        if (departmentOptions) {
          setDepartments(departmentOptions);
          departmentsLoaded.current = true;
        }
        setError(null);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load employees.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [query]);

  const locationToast = (location.state as { toast?: string } | null)?.toast;
  const displayedToast = toast ?? (locationToast ? { type: 'success' as const, message: locationToast } : null);
  const dismissToast = useCallback(() => {
    setToast(null);
    if (locationToast) navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, locationToast, navigate]);
  const updateFilters = (filters: Partial<Pick<EmployeeListQuery, 'search' | 'departmentId' | 'status' | 'employmentType'>>) => {
    setLoading(true);
    setError(null);
    setQuery((current) => ({ ...current, ...filters, page: 1 }));
  };

  const sort = (field: EmployeeSortField) => {
    setLoading(true);
    setError(null);
    setQuery((current) => ({
      ...current,
      page: 1,
      sortBy: field,
      sortOrder: current.sortBy === field && current.sortOrder === 'asc' ? 'desc' : 'asc',
    }));
  };

  const changeStatus = async (employee: EmployeeRecord) => {
    const deactivate = employee.employmentStatus !== 'INACTIVE';
    const status = deactivate ? 'INACTIVE' : 'ACTIVE';
    const action = deactivate ? 'deactivate' : 'reactivate';
    if (!window.confirm(`Are you sure you want to ${action} ${employee.firstName} ${employee.lastName}?`)) return;
    try {
      setLoading(true);
      const token = await accessToken();
      await updateEmployeeStatus(token, employee.id, status);
      setToast({ type: 'success', message: `${employee.firstName} ${employee.lastName} ${deactivate ? 'deactivated' : 'reactivated'}.` });
      await load(false);
    } catch (statusError) {
      setLoading(false);
      setToast({ type: 'error', message: statusError instanceof Error ? statusError.message : 'Unable to update employee status.' });
    }
  };

  if (loading && !result) return <LoadingSkeleton />;
  if (error && !result) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!result) return <EmptyState title="No employee data" message="The employee directory is unavailable." />;

  return (
    <section className="employee-page">
      <HRToast toast={displayedToast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div><span>Human Resources</span><h2>Employee management</h2><p>Search, filter and manage employee records.</p></div>
        <Link className="employee-primary-button" to="/dashboard/hr/employees/add">Add employee</Link>
      </div>
      <section className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div><h3>All employees</h3><p>{result.pagination.total} employee{result.pagination.total === 1 ? '' : 's'}</p></div>
          <EmployeeFilters departments={departments} filters={query} onChange={updateFilters} />
        </header>
        {error && <p className="employee-inline-error" role="alert">{error}</p>}
        {loading ? <LoadingSkeleton /> : result.data.length === 0 ? (
          <EmptyState title="No employees found" message="Try changing your search or filters." />
        ) : (
          <EmployeeTable
            employees={result.data}
            sortBy={query.sortBy}
            sortOrder={query.sortOrder}
            onSort={sort}
            onStatusChange={(employee) => void changeStatus(employee)}
          />
        )}
        <footer className="employee-pagination">
          <label>Rows per page
            <select value={query.pageSize} onChange={(event) => setQuery((current) => ({ ...current, pageSize: Number(event.target.value), page: 1 }))}>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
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
