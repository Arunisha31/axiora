export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type LeaveSession = 'FIRST_HALF' | 'SECOND_HALF';
export type LeaveRequestInput = {
  employeeId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  halfDaySession?: LeaveSession;
  reason: string;
  remarks?: string;
};
export type LeaveTypeInput = Omit<LeaveType, 'id' | 'isActive'>;

export type LeaveType = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  color: string;
  annualAllocationDays: string;
  isPaid: boolean;
  allowHalfDay: boolean;
  allowCarryForward: boolean;
  maxCarryForwardDays: string;
  isActive: boolean;
};

export type LeaveEmployee = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email?: string;
  department: { id: string; code?: string; name: string };
};

export type LeaveRequest = {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  departmentId: string;
  startDate: string;
  endDate: string;
  requestedDays: string;
  isPaid: boolean;
  isHalfDay: boolean;
  halfDaySession: LeaveSession | null;
  reason: string;
  remarks: string | null;
  status: LeaveStatus;
  createdAt: string;
  approvedAt: string | null;
  approvalRemarks: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  employee: LeaveEmployee;
  department: { id: string; name: string };
  leaveType: LeaveType;
  reconciliations?: Array<{
    attendanceDate: string;
    status: string;
    resolutionReason: string | null;
    attendance: { id: string; status: string; checkInAt: string | null; checkOutAt: string | null } | null;
  }>;
};

export type LeaveBalance = {
  id: string;
  year: number;
  allocatedDays: string;
  carriedForwardDays: string;
  usedDays: string;
  pendingDays: string;
  availableDays: string;
  employee: LeaveEmployee;
  leaveType: LeaveType;
};
export type LeaveBalanceAdjustment = {
  employeeId: string;
  leaveTypeId: string;
  year: number;
  field: 'allocatedDays' | 'carriedForwardDays' | 'usedDays';
  direction: 'ADD' | 'SUBTRACT';
  days: number;
  reason: string;
};

export type PageResult<T> = {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type LeaveQuery = {
  search?: string;
  departmentId?: string;
  leaveTypeId?: string;
  status?: LeaveStatus;
  fromDate?: string;
  toDate?: string;
  page: number;
  pageSize: number;
  sortBy?: 'requestedAt' | 'startDate' | 'employeeName' | 'status';
  sortOrder?: 'asc' | 'desc';
};

export type LeaveOverview = {
  date: string;
  timeZone: string;
  statistics: {
    totalRequests: number;
    pendingRequests: number;
    approvedRequests: number;
    rejectedRequests: number;
    cancelledRequests: number;
    employeesOnLeaveToday: number;
    upcomingApprovedLeaveCount: number;
  };
  departmentDistribution: Array<{ departmentId: string; departmentName: string; requestCount: number; approvedDays: string }>;
  leaveTypeDistribution: Array<{ leaveType: LeaveType; requestCount: number; approvedDays: string }>;
  employeesOnLeave: LeaveRequest[];
  upcomingApprovedLeaves: LeaveRequest[];
  recentRequests: LeaveRequest[];
};

export type LeaveCalendar = {
  year: number;
  month: number;
  timeZone: string;
  eligibleEmployees: number;
  days: Array<{
    date: string;
    employeesOnLeave: number;
    fullDayCount: number;
    halfDayCount: number;
    availableDayEquivalents: number;
    leaves: LeaveRequest[];
  }>;
};

export type LeaveBalanceResult = {
  year: number;
  data: LeaveBalance[];
  pagination: PageResult<LeaveBalance>['pagination'];
};

export type LeaveHistory = {
  employee: LeaveEmployee;
  balances: LeaveBalance[];
  requests: LeaveRequest[];
  pagination: PageResult<LeaveRequest>['pagination'];
};
