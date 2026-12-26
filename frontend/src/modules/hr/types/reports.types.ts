export type ReportOverview = {
  period: { startDate: string; endDate: string };
  statistics: {
    totalEmployees: number;
    activeEmployees: number;
    inactiveEmployees: number;
    terminatedEmployees: number;
    newEmployeesThisMonth: number;
    averageAttendancePercentage: number;
    absenteeismRate: number;
    leaveUtilizationRequests: number;
    shiftCoveragePercentage: number;
    approvedOvertimeHours: number;
    monthlyPayrollExpenditure: string;
    workforceTurnoverRate: number;
  };
  departmentDistribution: Array<{ departmentId: string; departmentName: string; count: number }>;
  trends: Array<{ year: number; month: number; joiners: number; payrollExpenditure: string }>;
};
