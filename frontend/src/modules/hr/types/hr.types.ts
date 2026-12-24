export type HROverview = {
  statistics: {
    totalEmployees: number;
    activeEmployees: number;
    inactiveEmployees: number;
    onLeaveEmployees: number;
    activeDepartments: number;
    newEmployeesThisMonth: number;
  };
  departmentDistribution: Array<{ departmentId: string; departmentName: string; count: number }>;
  employmentTypeDistribution: Array<{ employmentType: string; count: number }>;
  recentEmployees: Array<{
    id: string;
    employeeCode: string;
    firstName: string;
    lastName: string;
    designation: string;
    employmentStatus: string;
    joiningDate: string;
    department: { id: string; name: string };
  }>;
  unavailable: Record<string, string>;
};
