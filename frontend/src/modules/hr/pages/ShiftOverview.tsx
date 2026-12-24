import { useCallback, useEffect, useState } from "react";
import { keycloak } from "../../../App";
import StatCard from "../../../components/dashboard/StatCard";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "../../../components/dashboard/DashboardStates";
import { getShiftOverview } from "../api/shift.api";
import type { ShiftOverview as ShiftOverviewData } from "../types/shift.types";

async function token(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token)
    throw new Error("Keycloak did not provide an access token.");
  return keycloak.token;
}

export default function ShiftOverview() {
  const [data, setData] = useState<ShiftOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getShiftOverview(await token()));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load shift overview.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data)
    return (
      <EmptyState
        title="No shift data"
        message="Shift overview data was not returned."
      />
    );

  const stats = data.statistics;
  return (
    <section className="shift-page">
      <div className="dashboard-welcome">
        <div>
          <span>Human Resources</span>
          <h2>Shift Management</h2>
          <p>
            Roster snapshot for {data.date} · {data.timeZone}
          </p>
        </div>
        <button
          className="employee-secondary-button"
          type="button"
          onClick={() => void load()}
        >
          Refresh
        </button>
      </div>
      <section className="dashboard-stat-grid">
        <StatCard
          label="Active shift templates"
          value={stats.totalActiveShiftTypes}
        />
        <StatCard
          label="Employees scheduled today"
          value={stats.employeesScheduledToday}
        />
        <StatCard label="Morning shifts" value={stats.morningEmployees} />
        <StatCard label="Evening shifts" value={stats.eveningEmployees} />
        <StatCard
          label="Night shifts"
          value={stats.nightEmployees}
          tone="blue"
        />
        <StatCard label="General shifts" value={stats.generalEmployees} />
        <StatCard
          label="Unassigned employees"
          value={stats.unassignedEmployees}
          tone="amber"
        />
        <StatCard
          label="On approved leave"
          value={stats.employeesOnApprovedLeave}
        />
        <StatCard label="Weekly off" value={stats.employeesOnWeeklyOff} />
        <StatCard
          label="Scheduling conflicts"
          value={stats.schedulingConflicts}
          tone={stats.schedulingConflicts ? "rose" : undefined}
        />
      </section>
      <section className="dashboard-card-grid shift-overview-grid">
        <article className="dashboard-card">
          <header>
            <h3>Department coverage</h3>
            <p>Published roster for today</p>
          </header>
          {data.departmentCoverage.length ? (
            <div className="hr-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Employees</th>
                    <th>Scheduled</th>
                    <th>Weekly off</th>
                  </tr>
                </thead>
                <tbody>
                  {data.departmentCoverage.map((row) => (
                    <tr key={row.departmentId}>
                      <td>{row.departmentName}</td>
                      <td>{row.employees}</td>
                      <td>{row.scheduled}</td>
                      <td>{row.weeklyOff}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No department schedules"
              message="Published schedule coverage appears here."
            />
          )}
        </article>
        <article className="dashboard-card">
          <header>
            <h3>Upcoming assignments</h3>
            <p>Published shifts for the next seven days</p>
          </header>
          {data.upcomingAssignments.length ? (
            <div className="hr-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Shift</th>
                    <th>Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {data.upcomingAssignments.map((item) => (
                    <tr key={item.id}>
                      <td>{item.shiftDate.slice(0, 10)}</td>
                      <td>
                        {item.employee.firstName} {item.employee.lastName}
                        <small className="employee-secondary">
                          {item.employee.employeeCode}
                        </small>
                      </td>
                      <td>{item.department.name}</td>
                      <td>
                        <span
                          className="shift-color-dot"
                          style={{ backgroundColor: item.shift.color }}
                        />
                        {item.shift.name}
                      </td>
                      <td>
                        {item.shift.startTime}–{item.shift.endTime}
                        {item.shift.isOvernight ? " (+1 day)" : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No upcoming assignments"
              message="Published shifts in the next week appear here."
            />
          )}
          {data.upcomingLeaveWarnings > 0 && (
            <p className="shift-inline-warning">
              {data.upcomingLeaveWarnings} pending leave request(s) overlap the
              next seven days.
            </p>
          )}
        </article>
      </section>
    </section>
  );
}
