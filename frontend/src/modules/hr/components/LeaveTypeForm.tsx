import { useState } from 'react';
import type { LeaveType, LeaveTypeInput } from '../types/leave.types';

export default function LeaveTypeForm({
  initial,
  onCancel,
  onSubmit,
  submitting,
}: {
  initial?: LeaveType;
  onCancel: () => void;
  onSubmit: (input: LeaveTypeInput) => void;
  submitting: boolean;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [code, setCode] = useState(initial?.code ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [color, setColor] = useState(initial?.color ?? '#18a7ae');
  const [annualAllocationDays, setAnnualAllocationDays] = useState(initial?.annualAllocationDays ?? '0');
  const [maxCarryForwardDays, setMaxCarryForwardDays] = useState(initial?.maxCarryForwardDays ?? '0');
  const [isPaid, setIsPaid] = useState(initial?.isPaid ?? false);
  const [allowHalfDay, setAllowHalfDay] = useState(initial?.allowHalfDay ?? false);
  const [allowCarryForward, setAllowCarryForward] = useState(initial?.allowCarryForward ?? false);

  return (
    <form className="employee-form-section leave-form-card" onSubmit={(event) => {
      event.preventDefault();
      onSubmit({
        name: name.trim(), code: code.trim().toUpperCase(), description: description.trim() || null,
        color, annualAllocationDays, maxCarryForwardDays, isPaid, allowHalfDay, allowCarryForward,
      });
    }}>
      <header><h3>{initial ? 'Edit leave type' : 'Create leave type'}</h3><p>Allocations are configurable and are not statutory defaults.</p></header>
      <div className="employee-form-grid">
        <label>Name<input required minLength={2} maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Code<input required pattern="[A-Za-z0-9_-]{2,20}" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} /></label>
        <label>Annual allocation (days)<input type="number" min="0" max="365" step="0.01" required value={annualAllocationDays} onChange={(event) => setAnnualAllocationDays(event.target.value)} /></label>
        <label>Badge color<input type="color" value={color} onChange={(event) => setColor(event.target.value)} /></label>
        <label>Maximum carry-forward days<input type="number" min="0" max="365" step="0.01" required disabled={!allowCarryForward} value={maxCarryForwardDays} onChange={(event) => setMaxCarryForwardDays(event.target.value)} /></label>
        <label className="employee-form-wide">Description<textarea maxLength={1000} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
        <label className="leave-checkbox"><input type="checkbox" checked={isPaid} onChange={(event) => setIsPaid(event.target.checked)} /> Paid leave</label>
        <label className="leave-checkbox"><input type="checkbox" checked={allowHalfDay} onChange={(event) => setAllowHalfDay(event.target.checked)} /> Allow half-day</label>
        <label className="leave-checkbox"><input type="checkbox" checked={allowCarryForward} onChange={(event) => setAllowCarryForward(event.target.checked)} /> Allow carry-forward</label>
      </div>
      <div className="employee-form-actions leave-form-actions"><button className="employee-secondary-button" type="button" onClick={onCancel}>Cancel</button><button className="employee-primary-button" type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save leave type'}</button></div>
    </form>
  );
}
