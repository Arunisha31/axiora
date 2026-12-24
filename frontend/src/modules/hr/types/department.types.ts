import type { EmployeeListResponse, EmployeeRecord, EmployeeSortField } from './employee.types';

export type DepartmentStatus = 'ACTIVE' | 'INACTIVE';
export type DepartmentSortField = 'code' | 'name' | 'createdAt' | 'status';

export type DepartmentEmployeeHead = Pick<EmployeeRecord, 'id' | 'employeeCode' | 'firstName' | 'lastName'>;

export type DepartmentRecord = {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  headEmployeeId: string | null;
  headEmployee: DepartmentEmployeeHead | null;
  createdAt: string;
  updatedAt: string;
  totalEmployees?: number;
  activeEmployees?: number;
};

export type DepartmentInput = {
  code: string;
  name: string;
  description: string | null;
  status: DepartmentStatus;
  headEmployeeId: string | null;
};

export type DepartmentListQuery = {
  search?: string;
  status?: DepartmentStatus;
  page: number;
  pageSize: number;
  sortBy: DepartmentSortField;
  sortOrder: 'asc' | 'desc';
};

export type DepartmentListResponse = {
  data: DepartmentRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type DepartmentOverview = {
  department: DepartmentRecord;
  statistics: {
    totalEmployees: number;
    activeEmployees: number;
    inactiveEmployees: number;
    employeesOnLeave: number;
    terminatedEmployees: number;
  };
  employmentTypeDistribution: { employmentType: EmployeeRecord['employmentType']; count: number }[];
};

export type DepartmentEmployeeResponse = EmployeeListResponse & {
  data: EmployeeRecord[];
};

export type DepartmentEmployeeSortField = EmployeeSortField;
