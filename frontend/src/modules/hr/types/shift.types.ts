export type ShiftPeriod = "MORNING" | "EVENING" | "NIGHT" | "GENERAL";
export type ShiftAssignmentStatus =
  "DRAFT" | "PUBLISHED" | "SUPERSEDED" | "CANCELLED";
export type ShiftScheduleStatus =
  "DRAFT" | "PUBLISHED" | "SUPERSEDED" | "CANCELLED";

export type ShiftTemplate = {
  id: string;
  name: string;
  code: string;
  version: number;
  period: ShiftPeriod;
  description: string | null;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  expectedWorkingMinutes: number;
  lateGraceMinutes: number;
  earlyDepartureGraceMinutes: number;
  minimumHalfDayMinutes: number;
  isOvernight: boolean;
  color: string;
  isActive: boolean;
  isLatest: boolean;
};

export type ShiftSchedule = {
  id: string;
  assignmentId: string;
  employeeId: string;
  departmentId: string;
  shiftId: string;
  shiftDate: string;
  shiftName: string;
  shiftCode: string;
  period: ShiftPeriod;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  expectedWorkingMinutes: number;
  lateGraceMinutes: number;
  earlyDepartureGraceMinutes: number;
  minimumHalfDayMinutes: number;
  isOvernight: boolean;
  isWeeklyOff: boolean;
  status: ShiftScheduleStatus;
  leaveConflictReason: string | null;
  employee?: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    employmentStatus?: string;
    department?: { id: string; code: string; name: string } | null;
  };
  department?: { id: string; code: string; name: string };
  shift?: ShiftTemplate;
  attendanceRecords?: Array<{
    id: string;
    attendanceDate: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    workingMinutes: number | null;
    lateMinutes: number | null;
    earlyDepartureMinutes: number | null;
    expectedWorkingMinutes: number | null;
    status: string;
    manuallyCorrected: boolean;
  }>;
  assignment?: {
    id: string;
    status: ShiftAssignmentStatus;
    rotationId: string | null;
  };
};

export type ShiftAssignment = {
  id: string;
  employeeId: string;
  shiftId: string;
  startDate: string;
  endDate: string;
  workingDays: number[];
  weeklyOffDays: number[];
  status: ShiftAssignmentStatus;
  remarks: string | null;
  changeReason: string | null;
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    employmentStatus: string;
    department: { id: string; code: string; name: string };
  };
  department: { id: string; code: string; name: string };
  shift: ShiftTemplate;
  schedules: ShiftSchedule[];
  conflicts?: {
    approvedConflicts: Array<{
      employeeId: string;
      date: string;
      leaveRequestId: string;
    }>;
    warnings: Array<{
      employeeId: string;
      date: string;
      leaveRequestId: string;
      message: string;
    }>;
  };
};

export type ShiftOverview = {
  date: string;
  timeZone: string;
  statistics: {
    totalActiveShiftTypes: number;
    employeesScheduledToday: number;
    morningEmployees: number;
    eveningEmployees: number;
    nightEmployees: number;
    generalEmployees: number;
    unassignedEmployees: number;
    employeesOnApprovedLeave: number;
    employeesOnWeeklyOff: number;
    schedulingConflicts: number;
  };
  departmentCoverage: Array<{
    departmentId: string;
    departmentName: string;
    employees: number;
    scheduled: number;
    weeklyOff: number;
  }>;
  upcomingAssignments: Array<
    ShiftSchedule & {
      employee: { employeeCode: string; firstName: string; lastName: string };
      department: { name: string };
      shift: Pick<
        ShiftTemplate,
        "name" | "code" | "color" | "startTime" | "endTime" | "isOvernight"
      >;
    }
  >;
  upcomingLeaveWarnings: number;
};

export type ShiftRoster = {
  fromDate: string;
  toDate: string;
  timeZone: string;
  dates: string[];
  employees: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    department: { id: string; code: string; name: string };
    days: Array<{
      date: string;
      schedule: ShiftSchedule | null;
      leave: {
        id: string;
        status: "PENDING" | "APPROVED";
        isHalfDay: boolean;
        halfDaySession: string | null;
        leaveType: { name: string; code: string; color: string };
      } | null;
      attendance: {
        status: string;
        checkInAt: string | null;
        checkOutAt: string | null;
      } | null;
      state: "SCHEDULED" | "UNASSIGNED";
    }>;
  }>;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type ShiftRotation = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: "DRAFT" | "GENERATED" | "CANCELLED";
  workingDays: number[];
  weeklyOffDays: number[];
  patterns: Array<{
    id: string;
    shiftId: string;
    sequence: number;
    durationDays: number;
    shift: ShiftTemplate;
  }>;
  members: Array<{
    id: string;
    employeeId: string;
    employee: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
    };
  }>;
};

export type ShiftRotationPreview = {
  rotationId: string;
  dates: Array<{
    employeeId: string;
    employee: {
      id: string;
      employeeCode: string;
      firstName: string;
      lastName: string;
      departmentId: string;
    };
    date: string;
    shift: ShiftTemplate;
    isWeeklyOff: boolean;
  }>;
  conflicts: Array<{ employeeId: string; date: string }>;
  leaveWarnings: Array<{ employeeId: string; date: string }>;
  canGenerate: boolean;
};

export type ShiftHistory = {
  employee: {
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    employmentStatus: string;
    department: { id: string; name: string };
  };
  year: number;
  currentShift: ShiftSchedule | null;
  upcomingShifts: ShiftSchedule[];
  weeklyOffDays: number[];
  history: ShiftSchedule[];
};

export type ShiftTemplateInput = {
  name: string;
  code: string;
  period: ShiftPeriod;
  description?: string | null;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  expectedWorkingMinutes: number;
  lateGraceMinutes: number;
  earlyDepartureGraceMinutes: number;
  minimumHalfDayMinutes: number;
  isOvernight: boolean;
  color: string;
};
export type ShiftAssignmentInput = {
  employeeId: string;
  shiftId: string;
  startDate: string;
  endDate: string;
  workingDays: number[];
  weeklyOffDays: number[];
  remarks?: string;
};
