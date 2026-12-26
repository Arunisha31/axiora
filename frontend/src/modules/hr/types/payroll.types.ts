export type PayrollOverview = {
  statistics: {
    payrollEligibleEmployees: number;
    employeesWithSalaryStructures: number;
    employeesWithoutSalaryStructures: number;
    currentMonthGrossPayroll: string;
    totalEarnings: string;
    totalDeductions: string;
    totalNetPayroll: string;
    pendingPayrollApprovals: number;
    approvedPayroll: number;
    recordedSalaryPayments: number;
  };
  departmentExpenses: Array<{ departmentId: string; departmentName: string; grossPayroll: string }>;
  monthlyExpenseTrend: Array<{ year: number; month: number; netPayroll: string }>;
  recentActivity: Array<{ id: string; year: number; month: number; status: string; createdAt: string }>;
};

export type SalaryComponent = {
  id: string;
  name: string;
  code: string;
  category: string;
  kind: 'EARNING' | 'DEDUCTION';
  calculationType: 'FIXED' | 'PERCENTAGE' | 'HOURLY';
  calculationBase: 'NONE' | 'GROSS' | 'BASIC' | 'COMPONENT' | 'OVERTIME' | 'WORKED_DAYS';
  fixedAmount: string;
  percentage: string;
  frequency: 'RECURRING' | 'ONE_TIME';
  isTaxable: boolean;
  isActive: boolean;
};

export type PayrollRun = {
  id: string;
  year: number;
  month: number;
  status: 'DRAFT' | 'PROCESSING' | 'CALCULATED' | 'APPROVED' | 'PAID' | 'CANCELLED' | 'FAILED';
  policyVersion: number;
  grossPayroll: string;
  totalEarnings: string;
  totalDeductions: string;
  netPayroll: string;
  employeeCount: number;
  createdAt: string;
};
