import type { AttendanceDisplayStatus } from '../types/attendance.types';

const labels: Record<AttendanceDisplayStatus, string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half day',
  ON_LEAVE: 'On leave',
  WEEK_OFF: 'Week off',
  HOLIDAY: 'Holiday',
  NOT_MARKED: 'Not marked',
};

export default function AttendanceStatusBadge({ status }: { status: AttendanceDisplayStatus }) {
  return (
    <span className={`attendance-status attendance-status-${status.toLowerCase()}`}>
      {labels[status]}
    </span>
  );
}
