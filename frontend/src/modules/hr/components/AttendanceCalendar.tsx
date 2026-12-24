import { Link } from 'react-router-dom';
import type { EmployeeAttendanceSummary } from '../types/attendance.types';
import AttendanceStatusBadge from './AttendanceStatusBadge';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function AttendanceCalendar({ summary }: { summary: EmployeeAttendanceSummary }) {
  const firstDay = new Date(`${summary.year}-${String(summary.month).padStart(2, '0')}-01T00:00:00Z`).getUTCDay();
  return (
    <article className="dashboard-card attendance-calendar-card">
      <header><h3>Monthly attendance calendar</h3><p>Unmarked days are derived from eligible past dates without a record.</p></header>
      <div className="attendance-calendar-grid" role="grid" aria-label="Monthly attendance calendar">
        {weekdays.map((day) => <div className="attendance-calendar-weekday" key={day}>{day}</div>)}
        {Array.from({ length: firstDay }, (_, index) => <div className="attendance-calendar-cell attendance-calendar-empty" key={`empty-${index}`} />)}
        {summary.days.map((day) => (
          <div className={`attendance-calendar-cell${day.status ? ` attendance-calendar-${day.status.toLowerCase()}` : ''}`} key={day.date}>
            <strong>{Number(day.date.slice(-2))}</strong>
            {day.status && <AttendanceStatusBadge status={day.status} />}
            {day.attendanceId && <Link aria-label={`Correct attendance for ${day.date}`} to={`/dashboard/hr/attendance/${day.attendanceId}/edit`}>Edit</Link>}
            {day.workingMinutes !== null && <small>{Math.floor(day.workingMinutes / 60)}h {day.workingMinutes % 60}m</small>}
          </div>
        ))}
      </div>
    </article>
  );
}
