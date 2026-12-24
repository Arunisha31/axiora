export type EmploymentStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE' | 'TERMINATED';
export type EmploymentType = 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN';
export type EmployeeSortField =
  | 'employeeCode'
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'designation'
  | 'joiningDate'
  | 'employmentStatus'
  | 'createdAt';

export type EmployeeRecord = {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  designation: string;
  departmentId: string;
  employeeRole: string;
  employmentType: EmploymentType;
  employmentStatus: EmploymentStatus;
  joiningDate: string;
  createdAt: string;
  updatedAt: string;
  department: { id: string; name: string; code: string };
};

export type EmployeeDepartment = {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
};

export type EmployeeInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  employeeCode: string;
  departmentId: string;
  designation: string;
  employmentType: EmploymentType;
  joiningDate: string;
  employmentStatus: EmploymentStatus;
};

export type EmployeeListQuery = {
  search?: string;
  departmentId?: string;
  status?: EmploymentStatus;
  employmentType?: EmploymentType;
  page: number;
  pageSize: number;
  sortBy: EmployeeSortField;
  sortOrder: 'asc' | 'desc';
};

export type EmployeeListResponse = {
  data: EmployeeRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};
