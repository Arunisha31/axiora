import { useCallback, useEffect, useState } from 'react';
import { keycloak, useAuth } from '../../../App';
import StatCard from '../../../components/dashboard/StatCard';
import { EmptyState, ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import { getHROverview } from '../api/hr.api';
import { getAttendanceOverview } from '../api/attendance.api';
import { getLeaveOverview } from '../api/leave.api';
import { getShiftOverview } from '../api/shift.api';
import { getPayrollOverview } from '../api/payroll.api';
import type { AttendanceOverview } from '../types/attendance.types';
import type { HROverview as HROverviewData } from '../types/hr.types';
import type { LeaveOverview as LeaveOverviewData } from '../types/leave.types';
import type { ShiftOverview as ShiftOverviewData } from '../types/shift.types';
import type { PayrollOverview } from '../types/payroll.types';

export default function HROverview() {
  const auth = useAuth();
  const [data, setData] = useState<HROverviewData | null>(null);
  const [attendance, setAttendance] = useState<AttendanceOverview | null>(null);
  const [leave, setLeave] = useState<LeaveOverviewData | null>(null);
  const [shifts, setShifts] = useState<ShiftOverviewData | null>(null);
  const [payroll, setPayroll] = useState<PayrollOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await keycloak.updateToken(30);
      if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
      const [overview, attendanceOverview, leaveOverview, shiftOverview] = await Promise.all([getHROverview(keycloak.token), getAttendanceOverview(keycloak.token), getLeaveOverview(keycloak.token), getShiftOverview(keycloak.token)]);
      const payrollResult = await getPayrollOverview(keycloak.token).then((value) => ({ value })).catch(() => ({ value: null }));
      setData(overview);
      setAttendance(attendanceOverview);
      setLeave(leaveOverview);
      setShifts(shiftOverview);
      setPayroll(payrollResult.value);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load HR overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data || !attendance || !leave || !shifts) return <EmptyState title="No HR data" message="No overview data was returned." />;

  const stats = data.statistics;
  const maxDepartment = Math.max(1, ...data.departmentDistribution.map((row) => row.count));
  const maxType = Math.max(1, ...data.employmentTypeDistribution.map((row) => row.count));
  return (
    <section>
      <div className="dashboard-welcome">
        <div>
          <span>Human Resources</span>
          <h2>Welcome back, {auth.employeeName || 'Employee'}</h2>
          <p>{new Intl.DateTimeFormat(undefined, { dateStyle: 'full' }).format(new Date())}</p>
        </div>
        <button type="button">Today</button>
      </div>
      <section className="dashboard-stat-grid">
        <StatCard label="Total Employees" value={stats.totalEmployees} />
        <StatCard label="Active Employees" value={stats.activeEmployees} />
        <StatCard label="On Leave Today" value={leave.statistics.employeesOnLeaveToday} tone="amber" />
        <StatCard label="Pending Leave Requests" value={leave.statistics.pendingRequests} tone="amber" />
        <StatCard label="New Joiners" value={stats.newEmployeesThisMonth} tone="blue" />
        <StatCard label="Departments" value={stats.activeDepartments} />
        <StatCard label="Inactive Employees" value={stats.inactiveEmployees} tone="rose" />
        <StatCard label="Present Today" value={attendance.statistics.present} />
        <StatCard label="Absent Today" value={attendance.statistics.absent} tone="rose" />
        <StatCard label="Not Yet Marked" value={attendance.statistics.notMarked} tone="amber" />
        <StatCard label="Attendance Today" value={`${attendance.statistics.attendancePercentage}%`} detail="Half-days = 0.5; excludes leave, week-off and holidays." tone="blue" />
        <StatCard label="Scheduled today" value={shifts.statistics.employeesScheduledToday} />
        <StatCard label="Unassigned today" value={shifts.statistics.unassignedEmployees} tone="amber" />
        <StatCard label="Schedule conflicts" value={shifts.statistics.schedulingConflicts} tone={shifts.statistics.schedulingConflicts ? 'rose' : undefined} />
        {payroll && <>
          <StatCard label="Current month payroll" value={`₹${payroll.statistics.currentMonthGrossPayroll}`} />
          <StatCard label="Employees without salary" value={payroll.statistics.employeesWithoutSalaryStructures} tone="amber" />
          <StatCard label="Pending payroll approvals" value={payroll.statistics.pendingPayrollApprovals} tone="amber" />
          <StatCard label="Recorded salary payments" value={payroll.statistics.recordedSalaryPayments} />
        </>}
      </section>
      <section className="hr-chart-grid">
        <article className="dashboard-card">
          <header>
            <h3>Employees by department</h3>
          </header>
          {data.departmentDistribution.length ? (
            <div className="hr-bars">
              {data.departmentDistribution.map((row) => (
                <div key={row.departmentId}>
                  <span>{row.departmentName}</span>
                  <i>
                    <b style={{ width: `${(row.count / maxDepartment) * 100}%` }} />
                  </i>
                  <strong>{row.count}</strong>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No department data" message="No employees are assigned to departments." />
          )}
        </article>
        <article className="dashboard-card">
          <header>
            <h3>Employment types</h3>
          </header>
          {data.employmentTypeDistribution.length ? (
            <div className="hr-bars">
              {data.employmentTypeDistribution.map((row) => (
                <div key={row.employmentType}>
                  <span>{row.employmentType}</span>
                  <i>
                    <b style={{ width: `${(row.count / maxType) * 100}%` }} />
                  </i>
                  <strong>{row.count}</strong>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No employment data" message="No employees are available." />
          )}
        </article>
      </section>
      <article className="dashboard-card hr-table-card">
        <header>
          <h3>Recent employees</h3>
        </header>
        {data.recentEmployees.length ? (
          <div className="hr-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Designation</th>
                  <th>Joined</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.recentEmployees.map((employee) => (
                  <tr key={employee.id}>
                    <td>{employee.employeeCode}</td>
                    <td>
                      {employee.firstName} {employee.lastName}
                    </td>
                    <td>{employee.department.name}</td>
                    <td>{employee.designation}</td>
                    <td>{new Date(employee.joiningDate).toLocaleDateString()}</td>
                    <td>{employee.employmentStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No recent employees" message="Employee records will appear here." />
        )}
      </article>
    </section>
  );
}
