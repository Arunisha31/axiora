import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { keycloak } from "../../../App";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "../../../components/dashboard/DashboardStates";
import { getEmployeeDepartments, getEmployees } from "../api/employee.api";
import {
  createBulkShiftAssignments,
  createShiftAssignment,
  getShiftAssignments,
  getShiftRoster,
  getShiftTemplates,
  publishShiftRoster,
  ShiftApiError,
  updateShiftAssignment,
} from "../api/shift.api";
import type {
  EmployeeDepartment,
  EmployeeRecord,
} from "../types/employee.types";
import type {
  ShiftAssignment,
  ShiftRoster as ShiftRosterData,
  ShiftTemplate,
} from "../types/shift.types";

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const isoToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
const firstOfMonth = (date: string) => `${date.slice(0, 7)}-01`;
const lastOfMonth = (date: string) => {
  const [year, month] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
};

async function token(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token)
    throw new Error("Keycloak did not provide an access token.");
  return keycloak.token;
}

export default function ShiftRoster() {
  const today = isoToday();
  const [fromDate, setFromDate] = useState(firstOfMonth(today));
  const [toDate, setToDate] = useState(lastOfMonth(today));
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [roster, setRoster] = useState<ShiftRosterData | null>(null);
  const [assignments, setAssignments] = useState<ShiftAssignment[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [departments, setDepartments] = useState<EmployeeDepartment[]>([]);
  const [shifts, setShifts] = useState<ShiftTemplate[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedAssignmentIds, setSelectedAssignmentIds] = useState<string[]>(
    [],
  );
  const [shiftId, setShiftId] = useState("");
  const [assignmentStart, setAssignmentStart] = useState(today);
  const [assignmentEnd, setAssignmentEnd] = useState(today);
  const [weeklyOffDays, setWeeklyOffDays] = useState<number[]>([0]);
  const [remarks, setRemarks] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [editingAssignment, setEditingAssignment] =
    useState<ShiftAssignment | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const workingDays = useMemo(
    () =>
      weekDays
        .map((_, day) => day)
        .filter((day) => !weeklyOffDays.includes(day)),
    [weeklyOffDays],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const currentToken = await token();
      const [
        rosterData,
        assignmentData,
        employeeData,
        departmentData,
        shiftData,
      ] = await Promise.all([
        getShiftRoster(currentToken, {
          fromDate,
          toDate,
          search,
          departmentId: departmentId || undefined,
          includeDraft: true,
          page: 1,
          pageSize: 50,
        }),
        getShiftAssignments(currentToken, {
          fromDate,
          toDate,
          includeDraft: true,
          page: 1,
          pageSize: 100,
        }),
        getEmployees(currentToken, {
          search: search || undefined,
          departmentId: departmentId || undefined,
          page: 1,
          pageSize: 100,
          sortBy: "lastName",
          sortOrder: "asc",
        }),
        getEmployeeDepartments(currentToken),
        getShiftTemplates(currentToken),
      ]);
      setRoster(rosterData);
      setAssignments(assignmentData.data);
      setEmployees(
        employeeData.data.filter((employee) =>
          ["ACTIVE", "ON_LEAVE"].includes(employee.employmentStatus),
        ),
      );
      setDepartments(departmentData);
      setShifts(shiftData);
      setSelectedAssignmentIds((current) =>
        current.filter((id) =>
          assignmentData.data.some(
            (assignment) =>
              assignment.id === id && assignment.status === "DRAFT",
          ),
        ),
      );
      if (!shiftId && shiftData.length) setShiftId(shiftData[0].id);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load the shift roster.",
      );
    } finally {
      setLoading(false);
    }
  }, [departmentId, fromDate, search, shiftId, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleEmployee = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };
  const toggleWeeklyOff = (day: number) => {
    setWeeklyOffDays((current) =>
      current.includes(day)
        ? current.filter((item) => item !== day)
        : [...current, day].sort(),
    );
  };
  const toggleAssignment = (assignment: ShiftAssignment) => {
    if (assignment.status !== "DRAFT") return;
    setSelectedAssignmentIds((current) =>
      current.includes(assignment.id)
        ? current.filter((id) => id !== assignment.id)
        : [...current, assignment.id],
    );
  };

  const createAssignments = async (event: FormEvent) => {
    event.preventDefault();
    if (
      editingAssignment?.status === "PUBLISHED" &&
      changeReason.trim().length < 5
    ) {
      setError(
        "A reason of at least five characters is required to revise a published schedule.",
      );
      return;
    }
    if (!selectedIds.length) {
      setError("Select at least one active employee.");
      return;
    }
    if (
      !editingAssignment &&
      selectedIds.length > 1 &&
      !window.confirm(
        `Create draft assignments for ${selectedIds.length} selected employees?`,
      )
    )
      return;
    if (workingDays.length === 0 || weeklyOffDays.length === 0) {
      setError("Choose at least one working day and one weekly-off day.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const base = {
        shiftId,
        startDate: assignmentStart,
        endDate: assignmentEnd,
        workingDays,
        weeklyOffDays,
        remarks: remarks.trim() || undefined,
      };
      const currentToken = await token();
      if (editingAssignment) {
        await updateShiftAssignment(currentToken, editingAssignment.id, {
          shiftId,
          startDate: assignmentStart,
          endDate: assignmentEnd,
          workingDays,
          weeklyOffDays,
          remarks: remarks.trim() || undefined,
          changeReason: changeReason.trim() || undefined,
        });
        setNotice(
          editingAssignment.status === "PUBLISHED"
            ? "A replacement draft was created. Publish it after reviewing the schedule change."
            : "Draft assignment updated.",
        );
        setEditingAssignment(null);
        setChangeReason("");
      } else if (selectedIds.length === 1) {
        await createShiftAssignment(currentToken, {
          ...base,
          employeeId: selectedIds[0],
        });
        setNotice("Draft shift assignment created.");
      } else {
        const result = await createBulkShiftAssignments(currentToken, {
          ...base,
          employeeIds: selectedIds,
        });
        setNotice(
          `${result.created} draft shift assignments created in one transaction.`,
        );
      }
      setSelectedIds([]);
      setRemarks("");
      await load();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to create shift assignments.",
      );
    } finally {
      setSaving(false);
    }
  };

  const editAssignment = (assignment: ShiftAssignment) => {
    setEditingAssignment(assignment);
    setShiftId(assignment.shiftId);
    setAssignmentStart(assignment.startDate.slice(0, 10));
    setAssignmentEnd(assignment.endDate.slice(0, 10));
    setWeeklyOffDays(assignment.weeklyOffDays);
    setSelectedIds([assignment.employeeId]);
    setRemarks(assignment.remarks ?? "");
    setChangeReason("");
    setError(null);
  };

  const cancelAssignment = async (assignment: ShiftAssignment) => {
    if (
      !window.confirm(
        `Cancel the ${assignment.status.toLowerCase()} assignment for ${assignment.employee.firstName} ${assignment.employee.lastName}?`,
      )
    )
      return;
    const reason =
      assignment.status === "PUBLISHED"
        ? window
            .prompt("Enter a reason for cancelling this published assignment:")
            ?.trim()
        : undefined;
    if (assignment.status === "PUBLISHED" && (!reason || reason.length < 5)) {
      setError(
        "A reason of at least five characters is required to cancel a published schedule.",
      );
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateShiftAssignment(await token(), assignment.id, {
        cancel: true,
        changeReason: reason,
      });
      setNotice("Shift assignment cancelled.");
      if (editingAssignment?.id === assignment.id) setEditingAssignment(null);
      await load();
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : "Unable to cancel shift assignment.",
      );
    } finally {
      setSaving(false);
    }
  };

  const publish = async () => {
    if (!selectedAssignmentIds.length) return;
    if (
      !window.confirm(
        `Publish ${selectedAssignmentIds.length} draft assignment(s)? Published schedules become effective for attendance.`,
      )
    )
      return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const currentToken = await token();
      let result: Awaited<ReturnType<typeof publishShiftRoster>>;
      try {
        result = await publishShiftRoster(currentToken, selectedAssignmentIds);
      } catch (publishError) {
        const conflicts =
          publishError instanceof ShiftApiError &&
          Array.isArray(publishError.details)
            ? (publishError.details as Array<{
                employeeId: string;
                date: string;
              }>)
            : [];
        if (!conflicts.length) throw publishError;
        const reason = window
          .prompt(
            `${conflicts.length} approved full-day leave conflict(s) need explicit resolution. Enter the HR resolution reason to apply to these dates:`,
          )
          ?.trim();
        if (!reason)
          throw new Error(
            "Publishing was cancelled because no leave conflict resolution reason was provided.",
          );
        result = await publishShiftRoster(
          currentToken,
          selectedAssignmentIds,
          conflicts.map((conflict) => ({
            employeeId: conflict.employeeId,
            shiftDate: conflict.date,
            reason,
          })),
        );
      }
      setNotice(
        `Published ${result.published} schedule(s). ${result.leaveWarnings.length} pending or half-day leave warning(s) remain visible for HR review.`,
      );
      setSelectedAssignmentIds([]);
      await load();
    } catch (publishError) {
      setError(
        publishError instanceof Error
          ? publishError.message
          : "Unable to publish roster.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="shift-page">
      <div className="dashboard-welcome">
        <div>
          <span>Shift Management</span>
          <h2>Roster and assignments</h2>
          <p>
            Draft schedules are not used by attendance until explicitly
            published.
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
      {error && (
        <p className="employee-inline-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="shift-inline-success" role="status">
          {notice}
        </p>
      )}
      <article className="dashboard-card shift-filter-card">
        <div className="employee-filters">
          <label>
            From date
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
            />
          </label>
          <label>
            To date
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
            />
          </label>
          <label>
            Department
            <select
              value={departmentId}
              onChange={(event) => setDepartmentId(event.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Employee search
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name or employee code"
            />
          </label>
        </div>
      </article>
      <form
        className="employee-form"
        onSubmit={(event) => void createAssignments(event)}
      >
        <section className="employee-form-section">
          <header>
            <h3>
              {editingAssignment
                ? `Revise ${editingAssignment.status.toLowerCase()} assignment`
                : "Assign a shift"}
            </h3>
            <p>
              {editingAssignment?.status === "PUBLISHED"
                ? "A replacement draft will be created and the original published schedule remains active until publication."
                : "Choose one employee for an individual assignment, or select multiple employees for a bulk transaction."}
            </p>
          </header>
          <div className="employee-form-grid">
            <label>
              Shift template
              <select
                required
                value={shiftId}
                onChange={(event) => setShiftId(event.target.value)}
              >
                {shifts.map((shift) => (
                  <option key={shift.id} value={shift.id}>
                    {shift.name} · {shift.code} v{shift.version}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Assignment start
              <input
                required
                type="date"
                value={assignmentStart}
                onChange={(event) => setAssignmentStart(event.target.value)}
              />
            </label>
            <label>
              Assignment end
              <input
                required
                type="date"
                value={assignmentEnd}
                onChange={(event) => setAssignmentEnd(event.target.value)}
              />
            </label>
            <label>
              Remarks
              <input
                maxLength={1000}
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
              />
            </label>
            {editingAssignment?.status === "PUBLISHED" && (
              <label className="employee-form-wide">
                Required change reason
                <input
                  required
                  minLength={5}
                  maxLength={1000}
                  value={changeReason}
                  onChange={(event) => setChangeReason(event.target.value)}
                />
              </label>
            )}
            <div className="employee-form-wide">
              <span className="shift-label">
                Weekly off days (remaining days are working days)
              </span>
              <div className="shift-weekday-options">
                {weekDays.map((day, index) => (
                  <label key={day} className="leave-checkbox">
                    <input
                      type="checkbox"
                      checked={weeklyOffDays.includes(index)}
                      onChange={() => toggleWeeklyOff(index)}
                    />
                    {day}
                  </label>
                ))}
              </div>
            </div>
            <div className="employee-form-wide">
              {editingAssignment ? (
                <p className="shift-muted">
                  Assigned employee:{" "}
                  <strong>
                    {editingAssignment.employee.firstName}{" "}
                    {editingAssignment.employee.lastName} ·{" "}
                    {editingAssignment.employee.employeeCode}
                  </strong>
                </p>
              ) : (
                <>
                  <div className="shift-selection-header">
                    <strong>Eligible employees ({employees.length})</strong>
                    <button
                      className="employee-actions-button"
                      type="button"
                      onClick={() =>
                        setSelectedIds(
                          selectedIds.length === employees.length
                            ? []
                            : employees.map((employee) => employee.id),
                        )
                      }
                    >
                      {selectedIds.length === employees.length
                        ? "Clear selection"
                        : "Select visible"}
                    </button>
                  </div>
                  {employees.length ? (
                    <div className="shift-employee-options">
                      {employees.map((employee) => (
                        <label key={employee.id} className="leave-checkbox">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(employee.id)}
                            onChange={() => toggleEmployee(employee.id)}
                          />
                          <span>
                            {employee.firstName} {employee.lastName}
                            <small>
                              {employee.employeeCode} ·{" "}
                              {employee.department.name}
                            </small>
                          </span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="shift-muted">
                      No eligible employees match the current filters.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
          <div className="employee-form-actions">
            {editingAssignment && (
              <button
                className="employee-secondary-button"
                type="button"
                onClick={() => {
                  setEditingAssignment(null);
                  setChangeReason("");
                  setSelectedIds([]);
                }}
              >
                Stop editing
              </button>
            )}
            <button
              className="employee-primary-button"
              type="submit"
              disabled={saving || !shifts.length}
            >
              {saving
                ? "Saving…"
                : editingAssignment
                  ? "Save schedule changes"
                  : selectedIds.length > 1
                    ? `Create ${selectedIds.length} drafts`
                    : "Create draft assignment"}
            </button>
          </div>
        </section>
      </form>
      <article className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div>
            <h3>Assignments in this period</h3>
            <p>
              Review drafts, revise published schedules, or cancel future
              assignments. Approved leave conflicts need an explicit resolution
              reason.
            </p>
          </div>
          <button
            className="employee-primary-button"
            type="button"
            disabled={saving || !selectedAssignmentIds.length}
            onClick={() => void publish()}
          >
            Publish selected ({selectedAssignmentIds.length})
          </button>
        </header>
        {loading ? (
          <LoadingSkeleton />
        ) : assignments.length ? (
          <div className="hr-table-wrap">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>Publish</th>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Shift</th>
                  <th>Period</th>
                  <th>Dates</th>
                  <th>State</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((assignment) => (
                  <tr key={assignment.id}>
                    <td>
                      {assignment.status === "DRAFT" ? (
                        <input
                          aria-label={`Select assignment for ${assignment.employee.employeeCode}`}
                          type="checkbox"
                          checked={selectedAssignmentIds.includes(
                            assignment.id,
                          )}
                          onChange={() => toggleAssignment(assignment)}
                        />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {assignment.employee.firstName}{" "}
                      {assignment.employee.lastName}
                      <small className="employee-secondary">
                        {assignment.employee.employeeCode}
                      </small>
                    </td>
                    <td>{assignment.department.name}</td>
                    <td>
                      {assignment.shift.name} ({assignment.shift.code})
                    </td>
                    <td>{assignment.shift.period}</td>
                    <td>
                      {assignment.startDate.slice(0, 10)} –{" "}
                      {assignment.endDate.slice(0, 10)}
                    </td>
                    <td>{assignment.status}</td>
                    <td>
                      <div className="employee-actions">
                        <button
                          type="button"
                          onClick={() => editAssignment(assignment)}
                        >
                          {assignment.status === "PUBLISHED"
                            ? "Revise"
                            : "Edit"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void cancelAssignment(assignment)}
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No assignments in this period"
            message="Create a shift assignment above, then publish it to make it effective."
          />
        )}
      </article>
      <article className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div>
            <h3>Daily roster</h3>
            <p>
              Published shifts, draft previews, approved and pending leave, and
              attendance are shown per employee.
            </p>
          </div>
        </header>
        {loading ? (
          <LoadingSkeleton />
        ) : error && !roster ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : roster?.employees.length ? (
          <div className="hr-table-wrap">
            <table className="employee-table shift-roster-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  {roster.dates.map((date) => (
                    <th key={date}>
                      {date.slice(5)}
                      <small className="employee-secondary">
                        {weekDays[new Date(`${date}T00:00:00Z`).getUTCDay()]}
                      </small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {roster.employees.map((employee) => (
                  <tr key={employee.id}>
                    <td>
                      {employee.firstName} {employee.lastName}
                      <small className="employee-secondary">
                        {employee.employeeCode} · {employee.department.name}
                      </small>
                    </td>
                    {employee.days.map((day) => (
                      <td key={day.date}>
                        {day.schedule ? (
                          <span
                            className={`shift-roster-cell ${day.schedule.status === "DRAFT" ? "shift-roster-draft" : ""}`}
                            style={{
                              borderColor:
                                day.schedule.shift?.color ?? "#18a7ae",
                            }}
                          >
                            {day.schedule.isWeeklyOff
                              ? "Weekly off"
                              : `${day.schedule.shiftName} · ${day.schedule.startTime}`}
                          </span>
                        ) : (
                          <span className="shift-muted">Unassigned</span>
                        )}
                        {day.leave && (
                          <small
                            className={`shift-leave-indicator ${day.leave.status === "PENDING" ? "shift-leave-pending" : ""}`}
                          >
                            {day.leave.leaveType.code}
                            {day.leave.isHalfDay ? " ½" : ""} ·{" "}
                            {day.leave.status.toLowerCase()}
                          </small>
                        )}
                        {day.attendance && (
                          <small className="shift-attendance-indicator">
                            {day.attendance.status.replace("_", " ")}
                          </small>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No employees in this view"
            message="Adjust the date or directory filters to view the roster."
          />
        )}
        {roster && roster.pagination.totalPages > 1 && (
          <p className="shift-muted">
            Showing the first 50 employees of {roster.pagination.total}; apply a
            search or department filter to narrow the roster.
          </p>
        )}
      </article>
    </section>
  );
}
