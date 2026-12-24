import { useCallback, useEffect, useState, type FormEvent } from "react";
import { keycloak } from "../../../App";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from "../../../components/dashboard/DashboardStates";
import {
  createShiftTemplate,
  getShiftTemplates,
  setShiftTemplateStatus,
  updateShiftTemplate,
} from "../api/shift.api";
import type {
  ShiftPeriod,
  ShiftTemplate,
  ShiftTemplateInput,
} from "../types/shift.types";

const blank: ShiftTemplateInput = {
  name: "",
  code: "",
  period: "GENERAL",
  description: "",
  startTime: "",
  endTime: "",
  breakMinutes: 0,
  expectedWorkingMinutes: 480,
  lateGraceMinutes: 0,
  earlyDepartureGraceMinutes: 0,
  minimumHalfDayMinutes: 240,
  isOvernight: false,
  color: "#18a7ae",
};

async function token(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token)
    throw new Error("Keycloak did not provide an access token.");
  return keycloak.token;
}

export default function ShiftTemplates() {
  const [shifts, setShifts] = useState<ShiftTemplate[]>([]);
  const [form, setForm] = useState<ShiftTemplateInput>(blank);
  const [editing, setEditing] = useState<ShiftTemplate | null>(null);
  const [includeInactive, setIncludeInactive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setShifts(await getShiftTemplates(await token(), includeInactive));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load shift templates.",
      );
    } finally {
      setLoading(false);
    }
  }, [includeInactive]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = <K extends keyof ShiftTemplateInput>(
    key: K,
    value: ShiftTemplateInput[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const edit = (shift: ShiftTemplate) => {
    setEditing(shift);
    setForm({
      name: shift.name,
      code: shift.code,
      period: shift.period,
      description: shift.description,
      startTime: shift.startTime,
      endTime: shift.endTime,
      breakMinutes: shift.breakMinutes,
      expectedWorkingMinutes: shift.expectedWorkingMinutes,
      lateGraceMinutes: shift.lateGraceMinutes,
      earlyDepartureGraceMinutes: shift.earlyDepartureGraceMinutes,
      minimumHalfDayMinutes: shift.minimumHalfDayMinutes,
      isOvernight: shift.isOvernight,
      color: shift.color,
    });
    setNotice(null);
  };

  const reset = () => {
    setEditing(null);
    setForm(blank);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const currentToken = await token();
      if (editing) await updateShiftTemplate(currentToken, editing.id, form);
      else await createShiftTemplate(currentToken, form);
      setNotice(
        editing
          ? "A new immutable shift template version was created."
          : "Shift template created.",
      );
      reset();
      await load();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save shift template.",
      );
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (shift: ShiftTemplate) => {
    setError(null);
    setNotice(null);
    try {
      await setShiftTemplateStatus(await token(), shift.id, !shift.isActive);
      setNotice(
        `Shift template ${shift.isActive ? "deactivated" : "activated"}.`,
      );
      await load();
    } catch (toggleError) {
      setError(
        toggleError instanceof Error
          ? toggleError.message
          : "Unable to update shift status.",
      );
    }
  };

  return (
    <section className="shift-page">
      <div className="dashboard-welcome">
        <div>
          <span>Shift Management</span>
          <h2>Shift templates</h2>
          <p>Versioned configurations used as immutable roster snapshots.</p>
        </div>
        <label className="shift-toggle">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(event) => setIncludeInactive(event.target.checked)}
          />
          Show inactive
        </label>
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
      <form className="employee-form" onSubmit={(event) => void submit(event)}>
        <section className="employee-form-section">
          <header>
            <h3>
              {editing
                ? `Create version ${editing.version + 1}`
                : "Create shift template"}
            </h3>
            <p>
              Set the actual shift times and grace periods used by your
              organization.
            </p>
          </header>
          <div className="employee-form-grid">
            <label>
              Shift name
              <input
                required
                minLength={2}
                maxLength={80}
                value={form.name}
                onChange={(event) => change("name", event.target.value)}
              />
            </label>
            <label>
              Code
              <input
                required
                maxLength={20}
                value={form.code}
                onChange={(event) =>
                  change("code", event.target.value.toUpperCase())
                }
              />
            </label>
            <label>
              Shift period
              <select
                value={form.period}
                onChange={(event) =>
                  change("period", event.target.value as ShiftPeriod)
                }
              >
                <option value="MORNING">Morning</option>
                <option value="EVENING">Evening</option>
                <option value="NIGHT">Night</option>
                <option value="GENERAL">General</option>
              </select>
            </label>
            <label>
              Color
              <input
                type="color"
                value={form.color}
                onChange={(event) => change("color", event.target.value)}
              />
            </label>
            <label>
              Start time
              <input
                required
                type="time"
                value={form.startTime}
                onChange={(event) => change("startTime", event.target.value)}
              />
            </label>
            <label>
              End time
              <input
                required
                type="time"
                value={form.endTime}
                onChange={(event) => change("endTime", event.target.value)}
              />
            </label>
            <label>
              Break (minutes)
              <input
                required
                type="number"
                min={0}
                max={720}
                value={form.breakMinutes}
                onChange={(event) =>
                  change("breakMinutes", Number(event.target.value))
                }
              />
            </label>
            <label>
              Expected working minutes
              <input
                required
                type="number"
                min={1}
                max={1440}
                value={form.expectedWorkingMinutes}
                onChange={(event) =>
                  change("expectedWorkingMinutes", Number(event.target.value))
                }
              />
            </label>
            <label>
              Late grace (minutes)
              <input
                required
                type="number"
                min={0}
                max={720}
                value={form.lateGraceMinutes}
                onChange={(event) =>
                  change("lateGraceMinutes", Number(event.target.value))
                }
              />
            </label>
            <label>
              Early departure grace (minutes)
              <input
                required
                type="number"
                min={0}
                max={720}
                value={form.earlyDepartureGraceMinutes}
                onChange={(event) =>
                  change(
                    "earlyDepartureGraceMinutes",
                    Number(event.target.value),
                  )
                }
              />
            </label>
            <label>
              Half-day minimum (minutes)
              <input
                required
                type="number"
                min={1}
                max={1440}
                value={form.minimumHalfDayMinutes}
                onChange={(event) =>
                  change("minimumHalfDayMinutes", Number(event.target.value))
                }
              />
            </label>
            <label className="leave-checkbox">
              <input
                type="checkbox"
                checked={form.isOvernight}
                onChange={(event) =>
                  change("isOvernight", event.target.checked)
                }
              />
              Shift crosses midnight
            </label>
            <label className="employee-form-wide">
              Description
              <textarea
                maxLength={1000}
                rows={2}
                value={form.description ?? ""}
                onChange={(event) => change("description", event.target.value)}
              />
            </label>
          </div>
          <div className="employee-form-actions shift-form-actions">
            {editing && (
              <button
                className="employee-secondary-button"
                type="button"
                onClick={reset}
              >
                Cancel edit
              </button>
            )}
            <button
              className="employee-primary-button"
              type="submit"
              disabled={saving}
            >
              {saving
                ? "Saving…"
                : editing
                  ? "Save new version"
                  : "Create shift"}
            </button>
          </div>
        </section>
      </form>
      <article className="dashboard-card employee-directory-card">
        <header className="employee-directory-header">
          <div>
            <h3>Configured shifts</h3>
            <p>
              Editing creates a new version; assignments keep their published
              snapshots.
            </p>
          </div>
        </header>
        {loading ? (
          <LoadingSkeleton />
        ) : error && !shifts.length ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : shifts.length ? (
          <div className="hr-table-wrap">
            <table className="employee-table shift-template-table">
              <thead>
                <tr>
                  <th>Shift</th>
                  <th>Period</th>
                  <th>Hours</th>
                  <th>Expected</th>
                  <th>Version</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((shift) => (
                  <tr key={shift.id}>
                    <td>
                      <span
                        className="shift-color-dot"
                        style={{ backgroundColor: shift.color }}
                      />
                      <strong>{shift.name}</strong>
                      <small className="employee-secondary">{shift.code}</small>
                    </td>
                    <td>{shift.period}</td>
                    <td>
                      {shift.startTime}–{shift.endTime}
                      {shift.isOvernight ? " (+1 day)" : ""}
                    </td>
                    <td>{shift.expectedWorkingMinutes} min</td>
                    <td>v{shift.version}</td>
                    <td>
                      <span
                        className={`employee-status employee-status-${shift.isActive ? "active" : "inactive"}`}
                      >
                        {shift.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="employee-actions">
                        <button type="button" onClick={() => edit(shift)}>
                          New version
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggle(shift)}
                        >
                          {shift.isActive ? "Deactivate" : "Activate"}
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
            title="No shift templates"
            message="Create the first shift template using your organization’s schedule."
          />
        )}
      </article>
    </section>
  );
}
