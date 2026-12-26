CREATE TYPE "SalaryComponentKind" AS ENUM ('EARNING', 'DEDUCTION');
CREATE TYPE "SalaryCalculationType" AS ENUM ('FIXED', 'PERCENTAGE', 'HOURLY');
CREATE TYPE "SalaryCalculationBase" AS ENUM ('NONE', 'GROSS', 'BASIC', 'COMPONENT', 'OVERTIME', 'WORKED_DAYS');
CREATE TYPE "SalaryComponentFrequency" AS ENUM ('RECURRING', 'ONE_TIME');
CREATE TYPE "SalaryBasis" AS ENUM ('MONTHLY', 'ANNUAL');
CREATE TYPE "PayrollStatus" AS ENUM ('DRAFT', 'PROCESSING', 'CALCULATED', 'APPROVED', 'PAID', 'CANCELLED', 'FAILED');
CREATE TYPE "ProrationMethod" AS ENUM ('CALENDAR_DAYS', 'SCHEDULED_WORKING_DAYS');
CREATE TYPE "OvertimeApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

CREATE TABLE "SalaryComponent" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "kind" "SalaryComponentKind" NOT NULL,
    "calculationType" "SalaryCalculationType" NOT NULL DEFAULT 'FIXED',
    "calculationBase" "SalaryCalculationBase" NOT NULL DEFAULT 'NONE',
    "baseComponentId" TEXT,
    "fixedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "percentage" DECIMAL(7,4) NOT NULL DEFAULT 0,
    "minimumAmount" DECIMAL(12,2),
    "maximumAmount" DECIMAL(12,2),
    "frequency" "SalaryComponentFrequency" NOT NULL DEFAULT 'RECURRING',
    "isTaxable" BOOLEAN NOT NULL DEFAULT false,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryComponent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SalaryStructure" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "salaryBasis" "SalaryBasis" NOT NULL DEFAULT 'MONTHLY',
    "annualAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryStructure_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "SalaryStructureComponent" (
    "id" TEXT NOT NULL,
    "structureId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "fixedAmount" DECIMAL(12,2),
    "percentage" DECIMAL(7,4),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SalaryStructureComponent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EmployeeSalaryAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "structureId" TEXT NOT NULL,
    "monthlyGross" DECIMAL(12,2) NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "remarks" TEXT,
    "changeReason" TEXT,
    "modifiedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeSalaryAssignment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EmployeeSalaryOverride" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "fixedAmount" DECIMAL(12,2),
    "percentage" DECIMAL(7,4),
    "remarks" TEXT,

    CONSTRAINT "EmployeeSalaryOverride_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PayrollPolicy" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "frequency" TEXT NOT NULL DEFAULT 'MONTHLY',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "prorationMethod" "ProrationMethod" NOT NULL DEFAULT 'CALENDAR_DAYS',
    "unpaidLeavePolicy" JSONB NOT NULL,
    "absencePolicy" JSONB NOT NULL,
    "halfDayPolicy" JSONB NOT NULL,
    "overtimePolicy" JSONB NOT NULL,
    "nightShiftPolicy" JSONB NOT NULL,
    "roundingPolicy" JSONB NOT NULL,
    "statutoryPolicy" JSONB NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollPolicy_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PayrollRun" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "policyId" TEXT NOT NULL,
    "policyVersion" INTEGER NOT NULL,
    "departmentId" TEXT,
    "selectedEmployeeIds" JSONB,
    "sourceFingerprint" TEXT,
    "grossPayroll" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalEarnings" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalDeductions" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netPayroll" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "employeeCount" INTEGER NOT NULL DEFAULT 0,
    "calculationSnapshot" JSONB,
    "createdBy" TEXT NOT NULL,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "cancelledBy" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRun_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PayrollRecord" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "runId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "structureId" TEXT,
    "assignmentId" TEXT,
    "periodMonth" INTEGER NOT NULL,
    "periodYear" INTEGER NOT NULL,
    "eligibleDays" DECIMAL(7,2) NOT NULL,
    "paidDays" DECIMAL(7,2) NOT NULL,
    "unpaidDays" DECIMAL(7,2) NOT NULL,
    "overtimeMinutes" INTEGER NOT NULL DEFAULT 0,
    "grossEarnings" DECIMAL(14,2) NOT NULL,
    "totalEarnings" DECIMAL(14,2) NOT NULL,
    "totalDeductions" DECIMAL(14,2) NOT NULL,
    "netSalary" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "status" "PayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "warnings" JSONB NOT NULL DEFAULT '[]',
    "calculationSnapshot" JSONB NOT NULL,
    "sourceFingerprint" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayrollRecord_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PayrollRecordComponent" (
    "id" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "componentId" TEXT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "SalaryComponentKind" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "snapshot" JSONB NOT NULL,

    CONSTRAINT "PayrollRecordComponent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PayrollAdjustment" (
    "id" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollAdjustment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "PayrollPayment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "recordId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "paymentDate" TIMESTAMP(3) NOT NULL,
    "paymentMode" TEXT,
    "reference" TEXT,
    "remarks" TEXT,
    "recordedBy" TEXT NOT NULL,
    "externalStatus" TEXT NOT NULL DEFAULT 'NOT_EXTERNALLY_VERIFIED',
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayrollPayment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "OvertimeApproval" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "attendanceDate" DATE NOT NULL,
    "minutes" INTEGER NOT NULL,
    "hourlyRate" DECIMAL(12,2) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "OvertimeApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT NOT NULL,
    "remarks" TEXT,
    "requestedBy" TEXT NOT NULL,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "rejectedBy" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OvertimeApproval_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SalaryComponent_organizationId_isActive_effectiveFrom_idx" ON "SalaryComponent"("organizationId", "isActive", "effectiveFrom");
CREATE UNIQUE INDEX "SalaryComponent_organizationId_code_version_key" ON "SalaryComponent"("organizationId", "code", "version");
CREATE INDEX "SalaryStructure_organizationId_isActive_effectiveFrom_idx" ON "SalaryStructure"("organizationId", "isActive", "effectiveFrom");
CREATE UNIQUE INDEX "SalaryStructure_organizationId_name_version_key" ON "SalaryStructure"("organizationId", "name", "version");
CREATE INDEX "SalaryStructureComponent_componentId_idx" ON "SalaryStructureComponent"("componentId");
CREATE UNIQUE INDEX "SalaryStructureComponent_structureId_componentId_key" ON "SalaryStructureComponent"("structureId", "componentId");
CREATE INDEX "EmployeeSalaryAssignment_organizationId_employeeId_effectiv_idx" ON "EmployeeSalaryAssignment"("organizationId", "employeeId", "effectiveFrom", "effectiveTo");
CREATE INDEX "EmployeeSalaryAssignment_organizationId_departmentId_effect_idx" ON "EmployeeSalaryAssignment"("organizationId", "departmentId", "effectiveFrom");
CREATE UNIQUE INDEX "EmployeeSalaryOverride_assignmentId_componentId_key" ON "EmployeeSalaryOverride"("assignmentId", "componentId");
CREATE INDEX "PayrollPolicy_organizationId_effectiveFrom_idx" ON "PayrollPolicy"("organizationId", "effectiveFrom");
CREATE UNIQUE INDEX "PayrollPolicy_organizationId_version_key" ON "PayrollPolicy"("organizationId", "version");
CREATE INDEX "PayrollRun_organizationId_status_year_month_idx" ON "PayrollRun"("organizationId", "status", "year", "month");
CREATE INDEX "PayrollRun_organizationId_departmentId_idx" ON "PayrollRun"("organizationId", "departmentId");
CREATE UNIQUE INDEX "PayrollRun_organizationId_year_month_departmentId_key" ON "PayrollRun"("organizationId", "year", "month", "departmentId");
CREATE INDEX "PayrollRecord_organizationId_runId_status_idx" ON "PayrollRecord"("organizationId", "runId", "status");
CREATE INDEX "PayrollRecord_organizationId_departmentId_periodYear_period_idx" ON "PayrollRecord"("organizationId", "departmentId", "periodYear", "periodMonth");
CREATE UNIQUE INDEX "PayrollRecord_organizationId_employeeId_periodYear_periodMo_key" ON "PayrollRecord"("organizationId", "employeeId", "periodYear", "periodMonth");
CREATE INDEX "PayrollRecordComponent_recordId_idx" ON "PayrollRecordComponent"("recordId");
CREATE INDEX "PayrollRecordComponent_componentId_idx" ON "PayrollRecordComponent"("componentId");
CREATE INDEX "PayrollAdjustment_recordId_createdAt_idx" ON "PayrollAdjustment"("recordId", "createdAt");
CREATE INDEX "PayrollPayment_organizationId_paymentDate_idx" ON "PayrollPayment"("organizationId", "paymentDate");
CREATE INDEX "PayrollPayment_recordId_idx" ON "PayrollPayment"("recordId");
CREATE INDEX "PayrollPayment_employeeId_paymentDate_idx" ON "PayrollPayment"("employeeId", "paymentDate");
CREATE INDEX "OvertimeApproval_organizationId_status_attendanceDate_idx" ON "OvertimeApproval"("organizationId", "status", "attendanceDate");
CREATE INDEX "OvertimeApproval_organizationId_employeeId_attendanceDate_idx" ON "OvertimeApproval"("organizationId", "employeeId", "attendanceDate");
ALTER TABLE "SalaryComponent" ADD CONSTRAINT "SalaryComponent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SalaryComponent" ADD CONSTRAINT "SalaryComponent_baseComponentId_fkey" FOREIGN KEY ("baseComponentId") REFERENCES "SalaryComponent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SalaryStructure" ADD CONSTRAINT "SalaryStructure_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SalaryStructureComponent" ADD CONSTRAINT "SalaryStructureComponent_structureId_fkey" FOREIGN KEY ("structureId") REFERENCES "SalaryStructure"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SalaryStructureComponent" ADD CONSTRAINT "SalaryStructureComponent_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "SalaryComponent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeSalaryAssignment" ADD CONSTRAINT "EmployeeSalaryAssignment_structureId_fkey" FOREIGN KEY ("structureId") REFERENCES "SalaryStructure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EmployeeSalaryOverride" ADD CONSTRAINT "EmployeeSalaryOverride_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "EmployeeSalaryAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeSalaryOverride" ADD CONSTRAINT "EmployeeSalaryOverride_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "SalaryComponent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayrollPolicy" ADD CONSTRAINT "PayrollPolicy_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollRun" ADD CONSTRAINT "PayrollRun_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_runId_fkey" FOREIGN KEY ("runId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayrollRecord" ADD CONSTRAINT "PayrollRecord_structureId_fkey" FOREIGN KEY ("structureId") REFERENCES "SalaryStructure"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PayrollRecordComponent" ADD CONSTRAINT "PayrollRecordComponent_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "PayrollRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollRecordComponent" ADD CONSTRAINT "PayrollRecordComponent_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "SalaryComponent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PayrollAdjustment" ADD CONSTRAINT "PayrollAdjustment_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "PayrollRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollPayment" ADD CONSTRAINT "PayrollPayment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollPayment" ADD CONSTRAINT "PayrollPayment_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES "PayrollRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PayrollPayment" ADD CONSTRAINT "PayrollPayment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OvertimeApproval" ADD CONSTRAINT "OvertimeApproval_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OvertimeApproval" ADD CONSTRAINT "OvertimeApproval_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
