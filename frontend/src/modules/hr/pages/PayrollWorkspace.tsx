import { useCallback, useEffect, useState } from 'react';
import { keycloak } from '../../../App';
import StatCard from '../../../components/dashboard/StatCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import {
  approvePayrollRun, calculatePayrollRun, createPayrollRun, getDepartmentPayrollReport,
  getPayrollOverview, getPayrollRuns, getSalaryComponents,
} from '../api/payroll.api';
import type { PayrollOverview, PayrollRun, SalaryComponent } from '../types/payroll.types';

async function token() {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

type Props = { section: 'overview' | 'components' | 'structures' | 'assignments' | 'overtime' | 'processing' | 'history' | 'reports' | 'settings' };

export default function PayrollWorkspace({ section }: Props) {
  const [overview, setOverview] = useState<PayrollOverview | null>(null);
  const [components, setComponents] = useState<SalaryComponent[]>([]);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [report, setReport] = useState<Array<{ departmentName: string; grossPayroll: string; deductions: string; netPayroll: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const accessToken = await token();
      if (section === 'overview') setOverview(await getPayrollOverview(accessToken));
      if (section === 'components') setComponents(await getSalaryComponents(accessToken));
      if (['processing', 'history', 'overview', 'reports'].includes(section)) setRuns(await getPayrollRuns(accessToken));
      if (section === 'reports') setReport(await getDepartmentPayrollReport(accessToken));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load payroll data.');
    } finally { setLoading(false); }
  }, [section]);

  useEffect(() => void load(), [load]);

  const createRun = async () => {
    try {
      await createPayrollRun(await token(), { year, month });
      await load();
    } catch (actionError) { setError(actionError instanceof Error ? actionError.message : 'Unable to create payroll run.'); }
  };
  const calculate = async (id: string) => {
    await calculatePayrollRun(await token(), id); await load();
  };
  const approve = async (id: string) => {
    if (!window.confirm('Approve this payroll run? Approved records become immutable.')) return;
    await approvePayrollRun(await token(), id); await load();
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  const titles: Record<Props['section'], [string, string]> = {
    overview: ['Payroll Overview', 'Actual payroll statistics from PostgreSQL'],
    components: ['Salary Components', 'Configure earning and deduction components'],
    structures: ['Salary Structures', 'Reusable salary structures'],
    assignments: ['Employee Salaries', 'Salary assignments and revision history'],
    overtime: ['Overtime Management', 'Approved overtime and night shift entries'],
    processing: ['Process Payroll', 'Create, calculate, review and approve payroll runs'],
    history: ['Payroll History', 'Historical payroll runs and records'],
    reports: ['Payroll Reports', 'Department expense and payroll summaries'],
    settings: ['Payroll Settings', 'Policy version and INR payroll configuration'],
  };
  const [title, subtitle] = titles[section];
  return (
    <section className="payroll-page">
      <div className="dashboard-welcome">
        <div><span>Human Resources</span><h2>{title}</h2><p>{subtitle}</p></div>
        <button type="button" className="employee-secondary-button" onClick={() => void load()}>Refresh</button>
      </div>
      {section === 'overview' && overview && <>
        <section className="dashboard-stat-grid">
          <StatCard label="Payroll-eligible employees" value={overview.statistics.payrollEligibleEmployees} />
          <StatCard label="With salary structures" value={overview.statistics.employeesWithSalaryStructures} />
          <StatCard label="Without salary structures" value={overview.statistics.employeesWithoutSalaryStructures} tone="amber" />
          <StatCard label="Current month gross payroll" value={`₹${overview.statistics.currentMonthGrossPayroll}`} />
          <StatCard label="Total deductions" value={`₹${overview.statistics.totalDeductions}`} tone="amber" />
          <StatCard label="Net payroll" value={`₹${overview.statistics.totalNetPayroll}`} />
          <StatCard label="Pending approvals" value={overview.statistics.pendingPayrollApprovals} tone="amber" />
          <StatCard label="Recorded payments" value={overview.statistics.recordedSalaryPayments} />
        </section>
        <article className="dashboard-card">
          <header><h3>Department payroll expenses</h3></header>
          {overview.departmentExpenses.length ? <div className="hr-table-wrap"><table><thead><tr><th>Department</th><th>Gross payroll</th></tr></thead><tbody>{overview.departmentExpenses.map((row) => <tr key={row.departmentId}><td>{row.departmentName}</td><td>₹{row.grossPayroll}</td></tr>)}</tbody></table></div> : <EmptyState title="No department payroll" message="Calculated payroll records will appear here." />}
        </article>
      </>}
      {section === 'components' && (
        <article className="dashboard-card">
          <header><h3>Configured components</h3><p>Unique codes and historical effective configurations</p></header>
          {components.length ? <div className="hr-table-wrap"><table><thead><tr><th>Name</th><th>Code</th><th>Category</th><th>Type</th><th>Calculation</th><th>Status</th></tr></thead><tbody>{components.map((component) => <tr key={component.id}><td>{component.name}</td><td>{component.code}</td><td>{component.category}</td><td>{component.kind}</td><td>{component.calculationType === 'FIXED' ? `₹${component.fixedAmount}` : `${component.percentage}%`}</td><td>{component.isActive ? 'Active' : 'Inactive'}</td></tr>)}</tbody></table></div> : <EmptyState title="No salary components" message="Create an earning or deduction component from the payroll API." />}
        </article>
      )}
      {['processing', 'history'].includes(section) && <>
        {section === 'processing' && <article className="dashboard-card"><header><h3>Create payroll run</h3></header><div className="employee-form-actions"><label>Month <select value={month} onChange={(event) => setMonth(Number(event.target.value))}>{Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label><label>Year <input type="number" min="2000" max="2200" value={year} onChange={(event) => setYear(Number(event.target.value))} /></label><button type="button" className="employee-primary-button" onClick={() => void createRun()}>Create run</button></div></article>}
        <article className="dashboard-card"><header><h3>{section === 'processing' ? 'Payroll runs' : 'Payment history'}</h3></header>
          {runs.length ? <div className="hr-table-wrap"><table><thead><tr><th>Period</th><th>Status</th><th>Policy</th><th>Employees</th><th>Net payroll</th><th>Actions</th></tr></thead><tbody>{runs.map((run) => <tr key={run.id}><td>{run.year}-{String(run.month).padStart(2, '0')}</td><td>{run.status}</td><td>v{run.policyVersion}</td><td>{run.employeeCount}</td><td>₹{run.netPayroll}</td><td>{['DRAFT', 'FAILED'].includes(run.status) && <button type="button" className="employee-secondary-button" onClick={() => void calculate(run.id)}>Calculate</button>} {run.status === 'CALCULATED' && <button type="button" className="employee-primary-button" onClick={() => void approve(run.id)}>Approve</button>}</td></tr>)}</tbody></table></div> : <EmptyState title="No payroll runs" message="Create a monthly payroll run to begin." />}
        </article>
      </>}
      {section === 'reports' && <article className="dashboard-card"><header><h3>Department-wise payroll expenses</h3></header>{report.length ? <div className="hr-table-wrap"><table><thead><tr><th>Department</th><th>Gross payroll</th><th>Deductions</th><th>Net payroll</th></tr></thead><tbody>{report.map((row) => <tr key={row.departmentName}><td>{row.departmentName}</td><td>₹{row.grossPayroll}</td><td>₹{row.deductions}</td><td>₹{row.netPayroll}</td></tr>)}</tbody></table></div> : <EmptyState title="No report data" message="Approved and paid payroll records will appear here." />}</article>}
      {['structures', 'assignments', 'overtime', 'settings'].includes(section) && <article className="dashboard-card"><header><h3>{title}</h3></header><EmptyState title="Backend ready" message="This module is available through the secured payroll APIs. Full management operations can be extended in this workspace." /></article>}
    </section>
  );
}
