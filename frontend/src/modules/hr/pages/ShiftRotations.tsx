import { useCallback, useEffect, useState, type FormEvent } from "react";
import { keycloak } from "../../../App";
import {
  EmptyState,
  LoadingSkeleton,
} from "../../../components/dashboard/DashboardStates";
import { getEmployees } from "../api/employee.api";
import {
  createShiftRotation,
  generateShiftRotation,
  getShiftRotations,
  getShiftTemplates,
  previewShiftRotation,
} from "../api/shift.api";
import type { EmployeeRecord } from "../types/employee.types";
import type {
  ShiftRotation,
  ShiftRotationPreview,
  ShiftTemplate,
} from "../types/shift.types";

const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const isoToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );

async function token(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token)
    throw new Error("Keycloak did not provide an access token.");
  return keycloak.token;
}

export default function ShiftRotations() {
  const [rotations, setRotations] = useState<ShiftRotation[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [shifts, setShifts] = useState<ShiftTemplate[]>([]);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(isoToday());
  const [endDate, setEndDate] = useState(isoToday());
  const [employeeIds, setEmployeeIds] = useState<string[]>([]);
  const [weeklyOffDays, setWeeklyOffDays] = useState<number[]>([0]);
  const [patterns, setPatterns] = useState<
    Array<{ shiftId: string; durationDays: number }>
  >([]);
  const [preview, setPreview] = useState<ShiftRotationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const currentToken = await token();
      const [rotationRows, employeeResult, shiftRows] = await Promise.all([
        getShiftRotations(currentToken),
        getEmployees(currentToken, {
          page: 1,
          pageSize: 100,
          sortBy: "lastName",
          sortOrder: "asc",
        }),
        getShiftTemplates(currentToken),
      ]);
      setRotations(rotationRows);
      setEmployees(
        employeeResult.data.filter((employee) =>
          ["ACTIVE", "ON_LEAVE"].includes(employee.employmentStatus),
        ),
      );
      setShifts(shiftRows);
      setPatterns((current) =>
        current.length || !shiftRows.length
          ? current
          : [{ shiftId: shiftRows[0].id, durationDays: 7 }],
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load shift rotations.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const workingDays = weekDays
    .map((_, day) => day)
    .filter((day) => !weeklyOffDays.includes(day));
  const toggleEmployee = (id: string) =>
    setEmployeeIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  const toggleWeeklyOff = (day: number) =>
    setWeeklyOffDays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day].sort(),
    );

  const create = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    setPreview(null);
    try {
      const result = await createShiftRotation(await token(), {
        name,
        startDate,
        endDate,
        employeeIds,
        workingDays,
        weeklyOffDays,
        patterns,
      });
      setNotice(
        `Rotation created with ${result.members.length} employees and ${result.patterns.length} shift phase(s).`,
      );
      setName("");
      setEmployeeIds([]);
      await load();
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Unable to create rotation.",
      );
    } finally {
      setSaving(false);
    }
  };

  const previewRotation = async (rotationId: string) => {
    setError(null);
    setNotice(null);
    try {
      setPreview(await previewShiftRotation(await token(), rotationId));
    } catch (previewError) {
      setError(
        previewError instanceof Error
          ? previewError.message
          : "Unable to preview rotation.",
      );
    }
  };

  const generate = async (rotation: ShiftRotation) => {
    if (
      !window.confirm(
        `Generate draft assignment segments for ${rotation.members.length} employees? They remain unpublished until HR reviews the roster.`,
      )
    )
      return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await generateShiftRotation(await token(), rotation.id);
      setNotice(
        `${result.generated} draft assignment(s) generated. Review and publish them from Roster and Assignments.`,
      );
      setPreview(null);
      await load();
    } catch (generateError) {
      setError(
        generateError instanceof Error
          ? generateError.message
          : "Unable to generate rotation assignments.",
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
          <h2>Shift rotations</h2>
          <p>
            Preview patterned shifts and conflicts before generating unpublished
            assignment drafts.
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
      <form className="employee-form" onSubmit={(event) => void create(event)}>
        <section className="employee-form-section">
          <header>
            <h3>Create rotation</h3>
            <p>
              Each pattern applies for its configured consecutive calendar days.
              Generated assignments must be reviewed and published separately.
            </p>
          </header>
          <div className="employee-form-grid">
            <label>
              Rotation name
              <input
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              Start date
              <input
                required
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </label>
            <label>
              End date
              <input
                required
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
            <div className="employee-form-wide">
              <span className="shift-label">Weekly off days</span>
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
              <div className="shift-selection-header">
                <strong>Shift pattern</strong>
                <button
                  className="employee-actions-button"
                  type="button"
                  onClick={() =>
                    setPatterns((current) => [
                      ...current,
                      { shiftId: shifts[0]?.id ?? "", durationDays: 7 },
                    ])
                  }
                  disabled={!shifts.length}
                >
                  Add phase
                </button>
              </div>
              <div className="shift-pattern-list">
                {patterns.map((pattern, index) => (
                  <div className="shift-pattern-row" key={`pattern-${index}`}>
                    <label>
                      Phase {index + 1}
                      <select
                        required
                        value={pattern.shiftId}
                        onChange={(event) =>
                          setPatterns((current) =>
                            current.map((item, row) =>
                              row === index
                                ? { ...item, shiftId: event.target.value }
                                : item,
                            ),
                          )
                        }
                      >
                        {shifts.map((shift) => (
                          <option key={shift.id} value={shift.id}>
                            {shift.name} · {shift.period}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Duration (days)
                      <input
                        required
                        type="number"
                        min={1}
                        max={365}
                        value={pattern.durationDays}
                        onChange={(event) =>
                          setPatterns((current) =>
                            current.map((item, row) =>
                              row === index
                                ? {
                                    ...item,
                                    durationDays: Number(event.target.value),
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                    </label>
                    <button
                      className="employee-secondary-button"
                      type="button"
                      onClick={() =>
                        setPatterns((current) =>
                          current.filter((_, row) => row !== index),
                        )
                      }
                      disabled={patterns.length <= 1}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="employee-form-wide">
              <div className="shift-selection-header">
                <strong>Employees ({employees.length} available)</strong>
                <button
                  className="employee-actions-button"
                  type="button"
                  onClick={() =>
                    setEmployeeIds(
                      employeeIds.length === employees.length
                        ? []
                        : employees.map((employee) => employee.id),
                    )
                  }
                >
                  {employeeIds.length === employees.length
                    ? "Clear selection"
                    : "Select visible"}
                </button>
              </div>
              <div className="shift-employee-options">
                {employees.map((employee) => (
                  <label key={employee.id} className="leave-checkbox">
                    <input
                      type="checkbox"
                      checked={employeeIds.includes(employee.id)}
                      onChange={() => toggleEmployee(employee.id)}
                    />
                    <span>
                      {employee.firstName} {employee.lastName}
                      <small>
                        {employee.employeeCode} · {employee.department.name}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="employee-form-actions">
            <button
              className="employee-primary-button"
              type="submit"
              disabled={saving || !employeeIds.length || !patterns.length}
            >
              {saving
                ? "Saving…"
                : `Create rotation (${employeeIds.length} selected)`}
            </button>
          </div>
        </section>
      </form>
      {preview && (
        <article className="dashboard-card employee-directory-card">
          <header className="employee-directory-header">
            <div>
              <h3>Rotation preview</h3>
              <p>
                {preview.dates.length} employee/date entries ·{" "}
                {preview.conflicts.length} existing-schedule conflicts ·{" "}
                {preview.leaveWarnings.length} leave warnings
              </p>
            </div>
          </header>
          {preview.conflicts.length > 0 && (
            <p className="shift-inline-warning">
              Resolve overlapping assignments before generating this rotation.
            </p>
          )}
          {preview.leaveWarnings.length > 0 && (
            <p className="shift-inline-warning">
              Pending or approved leave overlaps are warnings. Approved full-day
              conflicts must be resolved at roster publication.
            </p>
          )}
          <div className="hr-table-wrap">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>Shift</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {preview.dates.slice(0, 100).map((item, index) => (
                  <tr key={`${item.employeeId}:${item.date}:${index}`}>
                    <td>{item.date}</td>
                    <td>
                      {item.employee.firstName} {item.employee.lastName} ·{" "}
                      {item.employee.employeeCode}
                    </td>
                    <td>{item.shift.name}</td>
                    <td>
                      {item.isWeeklyOff
                        ? "Weekly off"
                        : preview.conflicts.some(
                              (conflict) =>
                                conflict.employeeId === item.employeeId &&
                                conflict.date === item.date,
                            )
                          ? "Conflict"
                          : preview.leaveWarnings.some(
                                (warning) =>
                                  warning.employeeId === item.employeeId &&
                                  warning.date === item.date,
                              )
                            ? "Leave warning"
                            : "Available"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.dates.length > 100 && (
            <p className="shift-muted">
              Showing the first 100 projected employee/date entries.
            </p>
          )}
        </article>
      )}
      <article className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div>
            <h3>Configured rotations</h3>
            <p>
              Preview any draft before generation. Generated drafts appear in
              the roster for publication.
            </p>
          </div>
        </header>
        {loading ? (
          <LoadingSkeleton />
        ) : rotations.length ? (
          <div className="hr-table-wrap">
            <table className="employee-table">
              <thead>
                <tr>
                  <th>Rotation</th>
                  <th>Dates</th>
                  <th>Employees</th>
                  <th>Pattern</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rotations.map((rotation) => (
                  <tr key={rotation.id}>
                    <td>{rotation.name}</td>
                    <td>
                      {rotation.startDate.slice(0, 10)} –{" "}
                      {rotation.endDate.slice(0, 10)}
                    </td>
                    <td>{rotation.members.length}</td>
                    <td>
                      {rotation.patterns
                        .map(
                          (pattern) =>
                            `${pattern.shift.name} × ${pattern.durationDays}d`,
                        )
                        .join(" → ")}
                    </td>
                    <td>{rotation.status}</td>
                    <td>
                      <div className="employee-actions">
                        <button
                          type="button"
                          onClick={() => void previewRotation(rotation.id)}
                        >
                          Preview
                        </button>
                        {rotation.status === "DRAFT" && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void generate(rotation)}
                          >
                            Generate drafts
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No rotations"
            message="Create a rotation pattern to begin."
          />
        )}
      </article>
    </section>
  );
}
