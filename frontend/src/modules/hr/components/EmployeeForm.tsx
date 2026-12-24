import type { FormEvent } from 'react';
import { useState } from 'react';
import type { EmployeeDepartment, EmployeeInput, EmployeeRecord, EmploymentStatus, EmploymentType } from '../types/employee.types';

function dateInput(value?: string | null) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

export default function EmployeeForm({
  employee,
  departments,
  submitting,
  submitLabel,
  onSubmit,
}: {
  employee?: EmployeeRecord;
  departments: EmployeeDepartment[];
  submitting: boolean;
  submitLabel: string;
  onSubmit: (values: EmployeeInput) => void;
}) {
  const [dateError, setDateError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const text = (key: string) => String(values.get(key) ?? '').trim();
    const dateOfBirth = text('dateOfBirth');
    const joiningDate = text('joiningDate');
    const today = new Date().toISOString().slice(0, 10);
    if (dateOfBirth && dateOfBirth >= today) {
      setDateError('Date of birth must be before today.');
      return;
    }
    if (dateOfBirth && joiningDate && joiningDate < dateOfBirth) {
      setDateError('Joining date cannot be before date of birth.');
      return;
    }
    setDateError(null);
    onSubmit({
      firstName: text('firstName'),
      lastName: text('lastName'),
      email: text('email'),
      phone: text('phone') || null,
      dateOfBirth: dateOfBirth || null,
      gender: text('gender') || null,
      address: text('address') || null,
      employeeCode: text('employeeCode'),
      departmentId: text('departmentId'),
      designation: text('designation'),
      employmentType: text('employmentType') as EmploymentType,
      joiningDate,
      employmentStatus: text('employmentStatus') as EmploymentStatus,
    });
  }

  return (
    <form className="employee-form" onSubmit={submit}>
      {dateError && <p className="employee-inline-error" role="alert">{dateError}</p>}
      <section className="employee-form-section">
        <header><h3>Personal information</h3><p>Contact and personal details for the employee record.</p></header>
        <div className="employee-form-grid">
          <label>First name<input name="firstName" defaultValue={employee?.firstName ?? ''} required maxLength={100} autoComplete="given-name" /></label>
          <label>Last name<input name="lastName" defaultValue={employee?.lastName ?? ''} required maxLength={100} autoComplete="family-name" /></label>
          <label>Email<input name="email" type="email" defaultValue={employee?.email ?? ''} required maxLength={254} autoComplete="email" /></label>
          <label>Phone number<input name="phone" type="tel" defaultValue={employee?.phone ?? ''} maxLength={32} autoComplete="tel" /></label>
          <label>Date of birth<input name="dateOfBirth" type="date" defaultValue={dateInput(employee?.dateOfBirth)} /></label>
          <label>Gender<input name="gender" defaultValue={employee?.gender ?? ''} maxLength={50} /></label>
          <label className="employee-form-wide">Address<textarea name="address" defaultValue={employee?.address ?? ''} maxLength={500} rows={3} autoComplete="street-address" /></label>
        </div>
      </section>
      <section className="employee-form-section">
        <header><h3>Employment information</h3><p>Assign a department and record the employee’s position and status.</p></header>
        <div className="employee-form-grid">
          <label>Employee code<input name="employeeCode" defaultValue={employee?.employeeCode ?? ''} required maxLength={50} /></label>
          <label>Department
            <select name="departmentId" defaultValue={employee?.departmentId ?? ''} required>
              <option value="" disabled>Select department</option>
              {departments.map((department) => (
                <option
                  key={department.id}
                  value={department.id}
                  disabled={!department.isActive && department.id !== employee?.departmentId}
                >
                  {department.name}{department.isActive ? '' : ' (inactive)'}
                </option>
              ))}
            </select>
          </label>
          <label>Designation<input name="designation" defaultValue={employee?.designation ?? ''} required maxLength={120} /></label>
          <label>Employment type
            <select name="employmentType" defaultValue={employee?.employmentType ?? ''} required>
              <option value="" disabled>Select employment type</option>
              <option value="FULL_TIME">Full time</option>
              <option value="PART_TIME">Part time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERN">Intern</option>
            </select>
          </label>
          <label>Joining date<input name="joiningDate" type="date" defaultValue={dateInput(employee?.joiningDate)} required /></label>
          <label>Employment status
            <select name="employmentStatus" defaultValue={employee?.employmentStatus ?? 'ACTIVE'} required>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="ON_LEAVE">On leave</option>
              <option value="TERMINATED">Terminated</option>
            </select>
          </label>
        </div>
      </section>
      <div className="employee-form-actions">
        <button className="employee-primary-button" type="submit" disabled={submitting || departments.length === 0}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
