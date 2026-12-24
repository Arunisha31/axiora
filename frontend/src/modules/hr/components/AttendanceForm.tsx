import { useEffect, useState, type FormEvent } from 'react';
import { keycloak } from '../../../App';
import { getEmployee } from '../api/employee.api';
import { findEmployees } from '../api/attendance.api';
import type { EmployeeRecord, EmploymentStatus } from '../types/employee.types';
import type { AttendanceInput, AttendanceRecord, AttendanceStatus } from '../types/attendance.types';
export type AttendanceFormInput = Omit<AttendanceInput, 'employeeId'> & { employeeId?: string };

const attendanceStatuses: AttendanceStatus[] = [
  'PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'ON_LEAVE', 'WEEK_OFF', 'HOLIDAY',
];
const noTimeStatuses: AttendanceStatus[] = ['ABSENT', 'ON_LEAVE', 'WEEK_OFF', 'HOLIDAY'];

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

function localTime(value: string | null, timeZone: string) {
  if (!value) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const hour = parts.find((part) => part.type === 'hour')?.value ?? '00';
  const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';
  return `${hour}:${minute}`;
}

export default function AttendanceForm({
  attendance,
  employeeId,
  date,
  timeZone,
  submitting,
  onSubmit,
}: {
  attendance?: AttendanceRecord;
  employeeId?: string;
  date: string;
  timeZone: string;
  submitting: boolean;
  onSubmit: (input: AttendanceFormInput, reason: string) => void;
}) {
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeeOptions, setEmployeeOptions] = useState<EmployeeRecord[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(employeeId ?? attendance?.employeeId ?? '');
  const [employeeError, setEmployeeError] = useState<string | null>(null);
  const [loadingEmployees, setLoadingEmployees] = useState(!attendance);
  const [status, setStatus] = useState<AttendanceStatus>(attendance?.status ?? 'PRESENT');
  useEffect(() => {
    if (attendance) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const token = await accessToken();
          const statuses: EmploymentStatus[] = ['ACTIVE', 'ON_LEAVE'];
          const responses = await Promise.all(statuses.map((status) => findEmployees(token, {
            search: employeeSearch,
            status,
            page: 1,
            pageSize: 100,
            sortBy: 'lastName',
            sortOrder: 'asc',
          })));
          if (!active) return;
          const options = responses.flatMap((response) => response.data);
          let selectedUnavailable = false;
          if (selectedEmployeeId && !options.some((employee) => employee.id === selectedEmployeeId)) {
            try {
              const selected = await getEmployee(token, selectedEmployeeId);
              if (active) options.unshift(selected);
            } catch {
              selectedUnavailable = true;
            }
          }
          if (active) {
            setEmployeeOptions(options);
            setEmployeeError(selectedUnavailable ? 'The selected employee is unavailable.' : null);
          }
        } catch (error) {
          if (active) setEmployeeError(error instanceof Error ? error.message : 'Unable to load employees.');
        } finally {
          if (active) setLoadingEmployees(false);
        }
      })();
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [attendance, employeeSearch, selectedEmployeeId]);

  const timeFieldsDisabled = noTimeStatuses.includes(status);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (name: string) => String(values.get(name) ?? '').trim();
    const checkInTime = text('checkInTime');
    const checkOutTime = text('checkOutTime');
    if (!selectedEmployeeId) {
      setEmployeeError('Select an employee before saving attendance.');
      return;
    }
    if (checkOutTime && !checkInTime) {
      setEmployeeError('Enter a check-in time before check-out.');
      return;
    }
    setEmployeeError(null);
    onSubmit({
      ...(attendance ? {} : { employeeId: selectedEmployeeId }),
      attendanceDate: text('attendanceDate'),
      status,
      checkInTime: timeFieldsDisabled ? null : checkInTime || null,
      checkOutTime: timeFieldsDisabled ? null : checkOutTime || null,
      remarks: text('remarks') || null,
    }, text('reason'));
  }

  return (
    <form className="employee-form" onSubmit={submit}>
      {employeeError && <p className="employee-inline-error" role="alert">{employeeError}</p>}
      <section className="employee-form-section">
        <header><h3>Attendance record</h3><p>Times use {timeZone}. A check-out earlier than check-in is treated as an overnight shift.</p></header>
        <div className="employee-form-grid">
          {!attendance && (
            <>
              <label>Find employee
                <input value={employeeSearch} onChange={(event) => setEmployeeSearch(event.target.value)} placeholder="Search by code or name" />
              </label>
              <label>Employee
                <select value={selectedEmployeeId} onChange={(event) => setSelectedEmployeeId(event.target.value)} required>
                  <option value="">Select an eligible employee</option>
                  {employeeOptions.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.employeeCode} · {employee.firstName} {employee.lastName} · {employee.department.name}
                    </option>
                  ))}
                </select>
                {loadingEmployees && <small className="attendance-help">Loading employees…</small>}
              </label>
            </>
          )}
          {attendance?.employee && <label>Employee<input value={`${attendance.employee.employeeCode} · ${attendance.employee.firstName} ${attendance.employee.lastName}`} readOnly /></label>}
          <label>Attendance date<input name="attendanceDate" type="date" defaultValue={attendance?.attendanceDate.slice(0, 10) ?? date} required /></label>
          <label>Status
            <select name="status" value={status} onChange={(event) => setStatus(event.target.value as AttendanceStatus)} required>
              {attendanceStatuses.map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}
            </select>
          </label>
          <label>Check-in time<input name="checkInTime" type="time" defaultValue={localTime(attendance?.checkInAt ?? null, timeZone)} disabled={timeFieldsDisabled} /></label>
          <label>Check-out time<input name="checkOutTime" type="time" defaultValue={localTime(attendance?.checkOutAt ?? null, timeZone)} disabled={timeFieldsDisabled} /></label>
          <label className="employee-form-wide">Remarks<textarea name="remarks" defaultValue={attendance?.remarks ?? ''} maxLength={1000} rows={3} /></label>
          {attendance && (
            <label className="employee-form-wide">Correction reason
              <textarea name="reason" required minLength={3} maxLength={500} rows={2} placeholder="Explain why this attendance record is being corrected" />
            </label>
          )}
        </div>
      </section>
      <div className="employee-form-actions">
        <button className="employee-primary-button" type="submit" disabled={submitting || loadingEmployees && !attendance}>
          {submitting ? 'Saving…' : attendance ? 'Save correction' : 'Mark attendance'}
        </button>
      </div>
    </form>
  );
}
