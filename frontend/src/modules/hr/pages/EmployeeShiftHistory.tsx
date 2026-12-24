import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keycloak } from "../../../App";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "../../../components/dashboard/DashboardStates";
import { getEmployeeShiftHistory } from "../api/shift.api";
import type { ShiftHistory } from "../types/shift.types";

async function token(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token)
    throw new Error("Keycloak did not provide an access token.");
  return keycloak.token;
}

export default function EmployeeShiftHistory({
  employeeId,
}: {
  employeeId: string;
}) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState<ShiftHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getEmployeeShiftHistory(await token(), employeeId, year));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load employee shift history.",
      );
    } finally {
      setLoading(false);
    }
  }, [employeeId, year]);

  useEffect(() => {
    void load();
  }, [load]);
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data)
    return (
      <EmptyState
        title="No shift history"
        message="No employee shift history was returned."
      />
    );

  const employee = data.employee;
  return (
    <section className="shift-page">
      <div className="dashboard-welcome">
        <div>
          <span>Employee shift history · {employee.employeeCode}</span>
          <h2>
            {employee.firstName} {employee.lastName}
          </h2>
          <p>
            {employee.department.name} · {employee.employmentStatus}
          </p>
        </div>
        <div className="employee-page-actions">
          <label className="shift-year-picker">
            Year
            <input
              type="number"
              min={2000}
              max={2200}
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
            />
          </label>
          <Link
            className="employee-secondary-button"
            to={`/dashboard/hr/employees/${employee.id}`}
          >
            Back to employee
          </Link>
        </div>
      </div>
      <section className="dashboard-stat-grid">
        <article className="dashboard-stat-card dashboard-stat-teal">
          <div>
            <span>Current shift</span>
            <strong>{data.currentShift?.shiftName ?? "Not scheduled"}</strong>
          </div>
        </article>
        <article className="dashboard-stat-card dashboard-stat-blue">
          <div>
            <span>Upcoming shifts</span>
            <strong>{data.upcomingShifts.length}</strong>
          </div>
        </article>
        <article className="dashboard-stat-card dashboard-stat-amber">
          <div>
            <span>Schedule records ({year})</span>
            <strong>{data.history.length}</strong>
          </div>
        </article>
        <article className="dashboard-stat-card dashboard-stat-teal">
          <div>
            <span>Weekly off days</span>
            <strong>
              {data.weeklyOffDays
                .map(
                  (day) =>
                    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day],
                )
                .join(", ") || "Not set"}
            </strong>
          </div>
        </article>
      </section>
      <article className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div>
            <h3>Shift schedule history</h3>
            <p>
              Snapshots retain the assigned shift rules and publication state
              for each date.
            </p>
          </div>
        </header>
        {data.history.length ? (
          <div className="hr-table-wrap">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Shift</th>
                  <th>Hours</th>
                  <th>Expected</th>
                  <th>Attendance</th>
                  <th>Schedule status</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((schedule) => {
                  const attendance = schedule.attendanceRecords?.[0];
                  return (
                    <tr key={schedule.id}>
                      <td>
                        {schedule.shiftDate.slice(0, 10)}
                        {schedule.isWeeklyOff ? " · Weekly off" : ""}
                      </td>
                      <td>
                        <span
                          className="shift-color-dot"
                          style={{
                            backgroundColor: schedule.shift?.color ?? "#18a7ae",
                          }}
                        />
                        {schedule.shiftName} ({schedule.shiftCode})
                      </td>
                      <td>
                        {schedule.startTime}–{schedule.endTime}
                        {schedule.isOvernight ? " (+1 day)" : ""}
                      </td>
                      <td>
                        {schedule.isWeeklyOff
                          ? "—"
                          : `${schedule.expectedWorkingMinutes} min`}
                      </td>
                      <td>
                        {attendance
                          ? `${attendance.status.replace("_", " ")}${attendance.checkInAt ? ` · ${new Date(attendance.checkInAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}`
                          : "Not recorded"}
                      </td>
                      <td>{schedule.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No schedule history"
            message={`No shift assignments were found for ${year}.`}
          />
        )}
      </article>
    </section>
  );
}
