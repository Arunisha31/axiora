import type { LeaveCalendar as LeaveCalendarData } from '../types/leave.types';

export default function LeaveCalendar({ data }: { data: LeaveCalendarData }) {
  const offset = new Date(Date.UTC(data.year, data.month - 1, 1)).getUTCDay();
  const cells: Array<LeaveCalendarData['days'][number] | null> = [
    ...Array.from({ length: offset }, () => null),
    ...data.days,
  ];
  return (
    <div className="leave-calendar">
      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <strong className="leave-calendar-weekday" key={day}>{day}</strong>)}
      {cells.map((day, index) => day ? (
        <article className="leave-calendar-day" key={day.date}>
          <strong>{Number(day.date.slice(-2))}</strong>
          <small>{day.employeesOnLeave} on leave</small>
          <small>{day.availableDayEquivalents} available day equivalents</small>
          {day.leaves.slice(0, 3).map((leave) => (
            <span className="leave-calendar-entry" key={leave.id} style={{ borderColor: leave.leaveType.color }}>
              {leave.employee.firstName} {leave.employee.lastName}
              {leave.isHalfDay ? ' · ½' : ''}
              <small>{leave.leaveType.code}</small>
            </span>
          ))}
          {day.leaves.length > 3 && <small>+{day.leaves.length - 3} more</small>}
        </article>
      ) : <div className="leave-calendar-blank" key={`blank-${index}`} />)}
    </div>
  );
}
