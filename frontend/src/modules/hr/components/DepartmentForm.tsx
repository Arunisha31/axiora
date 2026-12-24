import type { FormEvent } from 'react';
import type { DepartmentEmployeeHead, DepartmentInput, DepartmentRecord } from '../types/department.types';

export default function DepartmentForm({
  department,
  eligibleHeads,
  submitting,
  onSubmit,
}: {
  department?: DepartmentRecord;
  eligibleHeads: DepartmentEmployeeHead[];
  submitting: boolean;
  onSubmit: (input: DepartmentInput) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    onSubmit({
      code: text('code'),
      name: text('name'),
      description: text('description') || null,
      status: (text('status') || 'ACTIVE') as DepartmentInput['status'],
      headEmployeeId: text('headEmployeeId') || null,
    });
  }

  return (
    <form className="employee-form" onSubmit={submit}>
      <section className="employee-form-section">
        <header><h3>Department information</h3><p>Manage the department identity, status and leadership.</p></header>
        <div className="employee-form-grid">
          <label>Department code<input name="code" defaultValue={department?.code ?? ''} required maxLength={50} /></label>
          <label>Department name<input name="name" defaultValue={department?.name ?? ''} required maxLength={120} /></label>
          <label className="employee-form-wide">Description<textarea name="description" defaultValue={department?.description ?? ''} maxLength={1000} rows={3} /></label>
          <label>Status
            <select name="status" defaultValue={department?.isActive === false ? 'INACTIVE' : 'ACTIVE'}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
          <label>Department head (optional)
            <select name="headEmployeeId" defaultValue={department?.headEmployeeId ?? ''} disabled={!department}>
              <option value="">No department head</option>
              {eligibleHeads.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.firstName} {employee.lastName} ({employee.employeeCode})
                </option>
              ))}
            </select>
            {!department && <small className="department-form-hint">Create the department first; assign an active employee from it afterward.</small>}
          </label>
        </div>
      </section>
      <div className="employee-form-actions">
        <button className="employee-primary-button" type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : department ? 'Save changes' : 'Create department'}
        </button>
      </div>
    </form>
  );
}
