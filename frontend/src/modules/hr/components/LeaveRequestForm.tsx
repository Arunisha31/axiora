import { useEffect, useMemo, useState } from 'react';
import { keycloak } from '../../../App';
import { getLeaveTypes } from '../api/leave.api';
import type { EmployeeRecord } from '../types/employee.types';
import type { LeaveRequestInput, LeaveType } from '../types/leave.types';
import { findEligibleEmployees } from '../leave.ui';

async function token(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function LeaveRequestForm({
  onSubmit,
  submitting,
}: {
  onSubmit: (input: LeaveRequestInput) => void;
  submitting: boolean;
}) {
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [employeeId, setEmployeeId] = useState('');
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDaySession, setHalfDaySession] = useState<'FIRST_HALF' | 'SECOND_HALF'>('FIRST_HALF');
  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const access = await token();
        const leaveTypes = await getLeaveTypes(access);
        if (!active) return;
        setTypes(leaveTypes);
        setLeaveTypeId(leaveTypes[0]?.id ?? '');
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load leave options.');
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setEmployeesLoading(true);
      void (async () => {
        try {
          const employees = await findEligibleEmployees(await token(), employeeSearch);
          if (active) setEmployees(employees);
        } catch (error) {
          if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load employees.');
        } finally {
          if (active) setEmployeesLoading(false);
        }
      })();
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [employeeSearch]);

  const selectedType = types.find((type) => type.id === leaveTypeId);
  const requestedDays = useMemo(() => {
    if (!startDate || !endDate || endDate < startDate) return 0;
    if (isHalfDay) return 0.5;
    return Math.floor((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000) + 1;
  }, [endDate, isHalfDay, startDate]);

  return (
    <form className="employee-form" onSubmit={(event) => {
      event.preventDefault();
      onSubmit({
        employeeId, leaveTypeId, startDate, endDate, isHalfDay,
        ...(isHalfDay ? { halfDaySession } : {}),
        reason: reason.trim(), ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      });
    }}>
      {loadError && <p className="employee-inline-error" role="alert">{loadError}</p>}
      <section className="employee-form-section">
        <header><h3>Leave request</h3><p>HR-created requests require approval before leave is applied.</p></header>
        <div className="employee-form-grid">
          <label>Search employees<input value={employeeSearch} onChange={(event) => { setEmployeeSearch(event.target.value); setEmployeeId(''); }} placeholder="Name or employee code" /></label>
          <label>Employee{employeesLoading ? ' · loading' : ''}
            <select required value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
              <option value="">Select an employee</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employeeCode} · {employee.firstName} {employee.lastName} — {employee.department.name}</option>)}
            </select>
          </label>
          <label>Leave type
            <select required value={leaveTypeId} onChange={(event) => setLeaveTypeId(event.target.value)}>
              {types.map((type) => <option key={type.id} value={type.id}>{type.name} ({type.code}){type.isPaid ? '' : ' · unpaid'}</option>)}
            </select>
          </label>
          <label>Start date<input type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label>End date<input type="date" required min={startDate || undefined} value={endDate} disabled={isHalfDay} onChange={(event) => setEndDate(event.target.value)} /></label>
          {selectedType?.allowHalfDay && <label className="leave-checkbox"><input type="checkbox" checked={isHalfDay} onChange={(event) => {
            setIsHalfDay(event.target.checked);
            if (event.target.checked) setEndDate(startDate);
          }} /> Half-day request</label>}
          {isHalfDay && <label>Half-day session
            <select value={halfDaySession} onChange={(event) => setHalfDaySession(event.target.value as 'FIRST_HALF' | 'SECOND_HALF')}>
              <option value="FIRST_HALF">First half</option><option value="SECOND_HALF">Second half</option>
            </select>
          </label>}
          <p className="leave-duration">Requested duration: <strong>{requestedDays.toFixed(1)} day{requestedDays === 1 ? '' : 's'}</strong></p>
          <label className="employee-form-wide">Reason<textarea required minLength={3} maxLength={1000} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
          <label className="employee-form-wide">Additional remarks<textarea maxLength={1000} rows={2} value={remarks} onChange={(event) => setRemarks(event.target.value)} /></label>
        </div>
      </section>
      <div className="employee-form-actions"><button className="employee-primary-button" type="submit" disabled={submitting || employeesLoading || !!loadError || !employeeId || !types.length || !startDate || !endDate || endDate < startDate || reason.trim().length < 3}>{submitting ? 'Submitting…' : 'Submit for approval'}</button></div>
    </form>
  );
}
