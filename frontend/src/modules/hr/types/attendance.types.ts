import type { EmployeeRecord } from './employee.types';

export type AttendanceStatus =
  | 'PRESENT'
  | 'ABSENT'
  | 'LATE'
  | 'HALF_DAY'
  | 'ON_LEAVE'
  | 'WEEK_OFF'
  | 'HOLIDAY';
export type AttendanceDisplayStatus = AttendanceStatus | 'NOT_MARKED';
export type AttendanceSortField = 'employeeCode' | 'firstName' | 'lastName' | 'department' | 'joiningDate';

export type AttendanceRecord = {
  id: string;
  organizationId: string;
  employeeId: string;
  attendanceDate: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workingMinutes: number | null;
  status: AttendanceStatus;
  remarks: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
  employee?: Pick<EmployeeRecord, 'id' | 'employeeCode' | 'firstName' | 'lastName' | 'email' | 'employmentStatus' | 'joiningDate'>
    & { department: { id: string; code: string; name: string } };
};

export type AttendanceDirectoryRow = {
  employee: Pick<EmployeeRecord, 'id' | 'employeeCode' | 'firstName' | 'lastName'>
    & { department: { id: string; code: string; name: string } };
  attendance: AttendanceRecord | null;
  openAttendance: AttendanceRecord | null;
  status: AttendanceDisplayStatus;
};

export type AttendanceListQuery = {
  date?: string;
  search?: string;
  departmentId?: string;
  status?: AttendanceDisplayStatus;
  page: number;
  pageSize: number;
  sortBy: AttendanceSortField;
  sortOrder: 'asc' | 'desc';
};

export type AttendanceListResponse = {
  date: string;
  timeZone: string;
  data: AttendanceDirectoryRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type AttendanceOverview = {
  date: string;
  timeZone: string;
  statistics: {
    totalEligibleEmployees: number;
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    onLeave: number;
    notMarked: number;
    workingEligibleEmployees: number;
    averageWorkingMinutes: number;
    attendancePercentage: number;
    attendancePercentageDefinition: string;
  };
  departmentDistribution: Array<{
    departmentId: string;
    departmentName: string;
    eligibleEmployees: number;
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    onLeave: number;
    attendancePercentage: number;
  }>;
  recentActivity: AttendanceRecord[];
};

export type AttendanceInput = {
  employeeId: string;
  attendanceDate: string;
  status: AttendanceStatus;
  checkInTime: string | null;
  checkOutTime: string | null;
  remarks: string | null;
};

export type BulkAttendanceInput = Omit<AttendanceInput, 'employeeId'> & { employeeIds: string[] };

export type EmployeeAttendanceSummary = {
  employee: Pick<EmployeeRecord, 'id' | 'employeeCode' | 'firstName' | 'lastName' | 'employmentStatus' | 'joiningDate'>
    & { department: { id: string; code: string; name: string } };
  month: number;
  year: number;
  timeZone: string;
  statistics: {
    present: number;
    absent: number;
    late: number;
    halfDay: number;
    onLeave: number;
    weekOff: number;
    holidays: number;
    notMarked: number;
    eligibleWorkingDays: number;
    attendancePercentage: number;
    totalWorkingMinutes: number;
    currentMonth: boolean;
  };
  days: Array<{
    date: string;
    status: AttendanceDisplayStatus | null;
    workingDay: boolean;
    attendanceId: string | null;
    checkInAt: string | null;
    checkOutAt: string | null;
    workingMinutes: number | null;
    remarks: string | null;
  }>;
  records: AttendanceRecord[];
};
