import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keycloak } from '../../../App';
import { ErrorState, LoadingSkeleton } from '../../../components/dashboard/DashboardStates';
import AttendanceForm, { type AttendanceFormInput } from '../components/AttendanceForm';
import HRToast, { type ToastMessage } from '../components/HRToast';
import { createAttendance, getAttendanceOverview, getAttendanceRecord, updateAttendance } from '../api/attendance.api';
import type { AttendanceRecord } from '../types/attendance.types';

async function accessToken(): Promise<string> {
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error('Keycloak did not provide an access token.');
  return keycloak.token;
}

export default function AttendanceMark({
  attendanceId,
  employeeId,
  initialDate,
}: {
  attendanceId?: string;
  employeeId?: string;
  initialDate?: string;
}) {
  const navigate = useNavigate();
  const [attendance, setAttendance] = useState<AttendanceRecord | null>(null);
  const [date, setDate] = useState(initialDate ?? '');
  const [timeZone, setTimeZone] = useState('Asia/Kolkata');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await accessToken();
        const [overview, record] = await Promise.all([
          getAttendanceOverview(token),
          attendanceId ? getAttendanceRecord(token, attendanceId) : Promise.resolve(null),
        ]);
        if (!active) return;
        setTimeZone(overview.timeZone);
        setDate(initialDate ?? record?.attendanceDate.slice(0, 10) ?? overview.date);
        setAttendance(record);
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load attendance form.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attendanceId, initialDate]);

  const submit = async (input: AttendanceFormInput, reason: string) => {
    setSubmitting(true);
    setError(null);
    try {
      const token = await accessToken();
      if (attendanceId) {
        await updateAttendance(token, attendanceId, {
          attendanceDate: input.attendanceDate,
          status: input.status,
          checkInTime: input.checkInTime,
          checkOutTime: input.checkOutTime,
          remarks: input.remarks,
          reason,
        });
      } else {
        const selectedEmployeeId = input.employeeId;
        if (!selectedEmployeeId) throw new Error('Select an employee before saving attendance.');
        await createAttendance(token, {
          employeeId: selectedEmployeeId,
          attendanceDate: input.attendanceDate,
          status: input.status,
          checkInTime: input.checkInTime,
          checkOutTime: input.checkOutTime,
          remarks: input.remarks,
        });
      }
      navigate('/dashboard/hr/attendance/daily', {
        state: { toast: attendanceId ? 'Attendance correction saved and audited.' : 'Attendance marked successfully.' },
      });
    } catch (submitError) {
      setToast({ type: 'error', message: submitError instanceof Error ? submitError.message : 'Unable to save attendance.' });
    } finally {
      setSubmitting(false);
    }
  };
  const dismissToast = useCallback(() => setToast(null), []);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} />;
  return (
    <section className="employee-page attendance-page">
      <HRToast toast={toast} onDismiss={dismissToast} />
      <div className="dashboard-welcome employee-page-heading">
        <div>
          <span>Attendance management</span>
          <h2>{attendanceId ? 'Correct attendance' : 'Mark attendance'}</h2>
          <p>{attendanceId ? 'Corrections require a reason and are added to the audit trail.' : 'Select an eligible employee and record attendance for a past or current date.'}</p>
        </div>
        <Link className="employee-secondary-button" to="/dashboard/hr/attendance/daily">Back to daily attendance</Link>
      </div>
      <AttendanceForm
        attendance={attendance ?? undefined}
        employeeId={employeeId}
        date={date}
        timeZone={timeZone}
        submitting={submitting}
        onSubmit={(input, reason) => void submit(input, reason)}
      />
    </section>
  );
}
