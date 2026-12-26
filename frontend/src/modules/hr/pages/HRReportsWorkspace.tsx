import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { keycloak } from '../../../App';
import StatCard from '../../../components/dashboard/StatCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { exportReport, getReport, getReportMetadata, getReportOverview } from '../api/reports.api';
import type { ReportOverview } from '../types/reports.types';

async function token() {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

type Section = 'overview' | 'workforce' | 'departments' | 'attendance' | 'leaves' | 'shifts' | 'payroll' | 'custom';

export default function HRReportsWorkspace({ section }: { section: Section }) {
  const [overview, setOverview] = useState<ReportOverview | null>(null);
  const [result, setResult] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<Record<string, string[]>>({});
  const [category, setCategory] = useState<'employee' | 'department' | 'attendance' | 'leave' | 'shift' | 'payroll'>('employee');
  const [fields, setFields] = useState<string[]>([]);
  const [format, setFormat] = useState<'csv' | 'xlsx' | 'pdf'>('csv');

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const accessToken = await token();
      if (section === 'overview') setOverview(await getReportOverview(accessToken));
      else if (section !== 'custom') setResult(await getReport(accessToken, section));
      else setMetadata(await getReportMetadata(accessToken));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load report.');
    } finally { setLoading(false); }
  }, [section]);

  useEffect(() => void load(), [load]);
  const runExport = async () => {
    try {
      await exportReport(await token(), { category, fields: fields.length ? fields : (metadata[category] ?? []), format, title: `${titles[category as Section] ?? category} Report` });
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Unable to export report.');
    }
  };
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const titles: Record<Section, string> = {
    overview: 'HR Analytics Overview', workforce: 'Workforce Reports', departments: 'Department Reports',
    attendance: 'Attendance Reports', leaves: 'Leave Reports', shifts: 'Shift Reports',
    payroll: 'Payroll Reports', custom: 'Custom Reports',
  };

  return (
    <section>
      <div className="dashboard-welcome"><div><span>Human Resources</span><h2>{titles[section]}</h2><p>Actual PostgreSQL records · Asia/Kolkata reporting timezone</p></div><button type="button" className="employee-secondary-button" onClick={() => void load()}>Refresh</button></div>
      {section === 'overview' && overview && <>
        <section className="dashboard-stat-grid">
          <StatCard label="Total employees" value={overview.statistics.totalEmployees} />
          <StatCard label="Active employees" value={overview.statistics.activeEmployees} />
          <StatCard label="Inactive employees" value={overview.statistics.inactiveEmployees} tone="amber" />
          <StatCard label="New joiners" value={overview.statistics.newEmployeesThisMonth} />
          <StatCard label="Employee separations" value={overview.statistics.terminatedEmployees} tone="rose" />
          <StatCard label="Average attendance" value={`${overview.statistics.averageAttendancePercentage}%`} />
          <StatCard label="Absenteeism rate" value={`${overview.statistics.absenteeismRate}%`} tone="amber" />
          <StatCard label="Leave utilization" value={overview.statistics.leaveUtilizationRequests} />
          <StatCard label="Shift coverage" value={`${overview.statistics.shiftCoveragePercentage}%`} />
          <StatCard label="Approved overtime" value={`${overview.statistics.approvedOvertimeHours} hours`} />
          <StatCard label="Monthly payroll" value={`₹${overview.statistics.monthlyPayrollExpenditure}`} />
          <StatCard label="Workforce turnover" value={`${overview.statistics.workforceTurnoverRate}%`} />
        </section>
        <section className="dashboard-card-grid">
          <article className="dashboard-card">
            <header><h3>Department workforce</h3></header>
            {overview.departmentDistribution.length ? <div style={{ height: 280 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={overview.departmentDistribution}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="departmentName" /><YAxis allowDecimals={false} /><Tooltip /><Legend /><Bar dataKey="count" name="Employees" fill="#177f86" /></BarChart></ResponsiveContainer></div> : <EmptyState title="No workforce data" message="Department distribution will appear when employee records exist." />}
          </article>
          <article className="dashboard-card">
            <header><h3>Workforce and payroll trends</h3></header>
            {overview.trends.length ? <div style={{ height: 280 }}><ResponsiveContainer width="100%" height="100%"><LineChart data={overview.trends}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" /><YAxis /><Tooltip /><Legend /><Line type="monotone" dataKey="joiners" name="New joiners" stroke="#177f86" /><Line type="monotone" dataKey="payrollExpenditure" name="Payroll (INR)" stroke="#65758b" /></LineChart></ResponsiveContainer></div> : <EmptyState title="No trend data" message="Historical trends require operational records." />}
          </article>
        </section>
      </>}
      {section !== 'overview' && section !== 'custom' && <article className="dashboard-card"><header><h3>{titles[section]} data</h3></header><pre style={{ maxHeight: 520, overflow: 'auto', whiteSpace: 'pre-wrap', color: '#334155' }}>{JSON.stringify(result, null, 2)}</pre></article>}
      {section === 'custom' && <article className="dashboard-card"><header><h3>Custom report builder</h3></header><div className="employee-form-actions">
        <label>Category<select value={category} onChange={(event) => { setCategory(event.target.value as typeof category); setFields([]); }}>{Object.keys(metadata).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label>Export format<select value={format} onChange={(event) => setFormat(event.target.value as typeof format)}><option value="csv">CSV</option><option value="xlsx">Excel</option><option value="pdf">PDF</option></select></label>
        <button type="button" className="employee-primary-button" onClick={() => void runExport()} disabled={!(metadata[category]?.length)}>Export report</button>
      </div><div className="hr-table-wrap"><table><thead><tr><th>Select</th><th>Server allowlisted field</th></tr></thead><tbody>{(metadata[category] ?? []).map((field) => <tr key={field}><td><input type="checkbox" checked={fields.includes(field)} onChange={(event) => setFields((current) => event.target.checked ? [...current, field] : current.filter((value) => value !== field))} /></td><td>{field}</td></tr>)}</tbody></table></div></article>}
    </section>
  );
}
