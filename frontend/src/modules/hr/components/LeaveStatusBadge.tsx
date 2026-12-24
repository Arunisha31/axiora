import type { LeaveStatus } from '../types/leave.types';

const labels: Record<LeaveStatus, string> = {
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CANCELLED: 'Cancelled',
};

export default function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  return <span className={`leave-status leave-status-${status.toLowerCase()}`}>{labels[status]}</span>;
}
