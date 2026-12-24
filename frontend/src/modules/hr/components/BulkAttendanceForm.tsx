import { useState, type FormEvent } from 'react';
import type { BulkAttendanceInput, AttendanceStatus } from '../types/attendance.types';

const statuses: AttendanceStatus[] = [
  'PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'ON_LEAVE', 'WEEK_OFF', 'HOLIDAY',
];
const noTimeStatuses: AttendanceStatus[] = ['ABSENT', 'ON_LEAVE', 'WEEK_OFF', 'HOLIDAY'];

export default function BulkAttendanceForm({
  employeeIds,
  date,
  submitting,
  onCancel,
  onSubmit,
}: {
  employeeIds: string[];
  date: string;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (input: BulkAttendanceInput) => void;
}) {
  const [status, setStatus] = useState<AttendanceStatus>('PRESENT');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm(`Mark ${employeeIds.length} employees as ${status.replace('_', ' ')} for ${date}? Existing records will not be overwritten.`)) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    onSubmit({
      employeeIds,
      attendanceDate: date,
      status,
      checkInTime: noTimeStatuses.includes(status) ? null : text('checkInTime') || null,
      checkOutTime: noTimeStatuses.includes(status) ? null : text('checkOutTime') || null,
      remarks: text('remarks') || null,
    });
  }

  return (
    <div className="attendance-modal-backdrop" role="presentation">
      <section className="attendance-bulk-modal" role="dialog" aria-modal="true" aria-labelledby="bulk-attendance-title">
        <header><h3 id="bulk-attendance-title">Bulk attendance</h3><p>{employeeIds.length} selected employees · {date}</p></header>
        <form className="employee-form-grid" onSubmit={submit}>
          <label>Status
            <select value={status} onChange={(event) => setStatus(event.target.value as AttendanceStatus)}>
              {statuses.map((item) => <option key={item} value={item}>{item.replace('_', ' ')}</option>)}
            </select>
          </label>
          <label>Check-in time<input name="checkInTime" type="time" disabled={noTimeStatuses.includes(status)} /></label>
          <label>Check-out time<input name="checkOutTime" type="time" disabled={noTimeStatuses.includes(status)} /></label>
          <label className="employee-form-wide">Remarks<textarea name="remarks" maxLength={1000} rows={3} /></label>
          <div className="employee-form-actions attendance-modal-actions">
            <button type="button" className="employee-secondary-button" onClick={onCancel}>Cancel</button>
            <button type="submit" className="employee-primary-button" disabled={submitting || employeeIds.length === 0}>{submitting ? 'Saving…' : 'Confirm bulk mark'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
