CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TYPE "LeaveHalfDaySession" AS ENUM ('FIRST_HALF', 'SECOND_HALF');
CREATE TYPE "LeaveBalanceTransactionType" AS ENUM (
  'INITIALIZATION',
  'CARRY_FORWARD',
  'REQUEST_RESERVED',
  'RESERVATION_RELEASED',
  'LEAVE_APPROVED',
  'LEAVE_CANCELLED',
  'ADJUSTMENT'
);
CREATE TYPE "LeaveAttendanceReconciliationStatus" AS ENUM (
  'RECONCILED',
  'CONFLICT',
  'RESOLVED_KEEP_EXISTING',
  'RESOLVED_AS_LEAVE',
  'CANCELLED'
);

ALTER TABLE "Attendance" ADD COLUMN "leaveRequestId" TEXT;

CREATE TABLE "LeaveType" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "description" TEXT,
  "color" TEXT NOT NULL DEFAULT '#18a7ae',
  "annualAllocationDays" DECIMAL(7,2) NOT NULL DEFAULT 0,
  "isPaid" BOOLEAN NOT NULL DEFAULT false,
  "allowHalfDay" BOOLEAN NOT NULL DEFAULT false,
  "allowCarryForward" BOOLEAN NOT NULL DEFAULT false,
  "maxCarryForwardDays" DECIMAL(7,2) NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LeaveType_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeaveBalance" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "leaveTypeId" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "allocatedDays" DECIMAL(7,2) NOT NULL DEFAULT 0,
  "carriedForwardDays" DECIMAL(7,2) NOT NULL DEFAULT 0,
  "usedDays" DECIMAL(7,2) NOT NULL DEFAULT 0,
  "pendingDays" DECIMAL(7,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LeaveBalance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeaveRequest" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "departmentId" TEXT NOT NULL,
  "leaveTypeId" TEXT NOT NULL,
  "startDate" DATE NOT NULL,
  "endDate" DATE NOT NULL,
  "requestedDays" DECIMAL(7,2) NOT NULL,
  "isPaid" BOOLEAN NOT NULL DEFAULT false,
  "isHalfDay" BOOLEAN NOT NULL DEFAULT false,
  "halfDaySession" "LeaveHalfDaySession",
  "reason" TEXT NOT NULL,
  "remarks" TEXT,
  "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
  "requestedBy" TEXT NOT NULL,
  "approvedBy" TEXT,
  "approvedAt" TIMESTAMP(3),
  "approvalRemarks" TEXT,
  "rejectedBy" TEXT,
  "rejectedAt" TIMESTAMP(3),
  "rejectionReason" TEXT,
  "cancelledBy" TEXT,
  "cancelledAt" TIMESTAMP(3),
  "cancellationReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LeaveRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeaveBalanceTransaction" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "balanceId" TEXT NOT NULL,
  "leaveRequestId" TEXT,
  "type" "LeaveBalanceTransactionType" NOT NULL,
  "amountDays" DECIMAL(7,2) NOT NULL,
  "reason" TEXT,
  "actorKeycloakId" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeaveBalanceTransaction_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LeaveAttendanceReconciliation" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "leaveRequestId" TEXT NOT NULL,
  "attendanceDate" DATE NOT NULL,
  "attendanceId" TEXT,
  "attendanceCreated" BOOLEAN NOT NULL DEFAULT false,
  "status" "LeaveAttendanceReconciliationStatus" NOT NULL,
  "conflictReason" TEXT,
  "resolutionReason" TEXT,
  "resolvedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LeaveAttendanceReconciliation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LeaveType_organizationId_isActive_idx" ON "LeaveType"("organizationId", "isActive");
CREATE UNIQUE INDEX "LeaveType_organizationId_code_key" ON "LeaveType"("organizationId", "code");
CREATE UNIQUE INDEX "LeaveType_organizationId_name_key" ON "LeaveType"("organizationId", "name");

CREATE INDEX "LeaveBalance_organizationId_year_leaveTypeId_idx" ON "LeaveBalance"("organizationId", "year", "leaveTypeId");
CREATE INDEX "LeaveBalance_organizationId_employeeId_year_idx" ON "LeaveBalance"("organizationId", "employeeId", "year");
CREATE UNIQUE INDEX "LeaveBalance_organizationId_employeeId_leaveTypeId_year_key"
  ON "LeaveBalance"("organizationId", "employeeId", "leaveTypeId", "year");

CREATE INDEX "LeaveRequest_organizationId_status_startDate_idx"
  ON "LeaveRequest"("organizationId", "status", "startDate");
CREATE INDEX "LeaveRequest_organizationId_employeeId_startDate_endDate_idx"
  ON "LeaveRequest"("organizationId", "employeeId", "startDate", "endDate");
CREATE INDEX "LeaveRequest_organizationId_leaveTypeId_startDate_idx"
  ON "LeaveRequest"("organizationId", "leaveTypeId", "startDate");
CREATE INDEX "LeaveRequest_organizationId_departmentId_startDate_idx"
  ON "LeaveRequest"("organizationId", "departmentId", "startDate");

CREATE INDEX "LeaveBalanceTransaction_organizationId_employeeId_createdAt_idx"
  ON "LeaveBalanceTransaction"("organizationId", "employeeId", "createdAt");
CREATE INDEX "LeaveBalanceTransaction_balanceId_createdAt_idx"
  ON "LeaveBalanceTransaction"("balanceId", "createdAt");
CREATE INDEX "LeaveBalanceTransaction_leaveRequestId_idx"
  ON "LeaveBalanceTransaction"("leaveRequestId");

CREATE INDEX "LeaveAttendanceReconciliation_organizationId_status_attenda_idx"
  ON "LeaveAttendanceReconciliation"("organizationId", "status", "attendanceDate");
CREATE INDEX "LeaveAttendanceReconciliation_attendanceId_idx"
  ON "LeaveAttendanceReconciliation"("attendanceId");
CREATE UNIQUE INDEX "LeaveAttendanceReconciliation_leaveRequestId_attendanceDate_key"
  ON "LeaveAttendanceReconciliation"("leaveRequestId", "attendanceDate");

CREATE INDEX "Attendance_leaveRequestId_idx" ON "Attendance"("leaveRequestId");

ALTER TABLE "Attendance"
  ADD CONSTRAINT "Attendance_leaveRequestId_fkey"
  FOREIGN KEY ("leaveRequestId") REFERENCES "LeaveRequest"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LeaveType"
  ADD CONSTRAINT "LeaveType_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveBalance"
  ADD CONSTRAINT "LeaveBalance_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveBalance"
  ADD CONSTRAINT "LeaveBalance_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeaveBalance"
  ADD CONSTRAINT "LeaveBalance_leaveTypeId_fkey"
  FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeaveRequest"
  ADD CONSTRAINT "LeaveRequest_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveRequest"
  ADD CONSTRAINT "LeaveRequest_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeaveRequest"
  ADD CONSTRAINT "LeaveRequest_departmentId_fkey"
  FOREIGN KEY ("departmentId") REFERENCES "Department"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeaveRequest"
  ADD CONSTRAINT "LeaveRequest_leaveTypeId_fkey"
  FOREIGN KEY ("leaveTypeId") REFERENCES "LeaveType"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeaveBalanceTransaction"
  ADD CONSTRAINT "LeaveBalanceTransaction_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveBalanceTransaction"
  ADD CONSTRAINT "LeaveBalanceTransaction_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeaveBalanceTransaction"
  ADD CONSTRAINT "LeaveBalanceTransaction_balanceId_fkey"
  FOREIGN KEY ("balanceId") REFERENCES "LeaveBalance"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LeaveBalanceTransaction"
  ADD CONSTRAINT "LeaveBalanceTransaction_leaveRequestId_fkey"
  FOREIGN KEY ("leaveRequestId") REFERENCES "LeaveRequest"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LeaveAttendanceReconciliation"
  ADD CONSTRAINT "LeaveAttendanceReconciliation_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveAttendanceReconciliation"
  ADD CONSTRAINT "LeaveAttendanceReconciliation_leaveRequestId_fkey"
  FOREIGN KEY ("leaveRequestId") REFERENCES "LeaveRequest"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeaveAttendanceReconciliation"
  ADD CONSTRAINT "LeaveAttendanceReconciliation_attendanceId_fkey"
  FOREIGN KEY ("attendanceId") REFERENCES "Attendance"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "LeaveType" (
  "id", "organizationId", "name", "code", "description", "color", "annualAllocationDays",
  "isPaid", "allowHalfDay", "allowCarryForward", "maxCarryForwardDays",
  "isActive", "createdAt", "updatedAt"
)
SELECT
  gen_random_uuid()::text,
  organization."id",
  defaults."name",
  defaults."code",
  defaults."description",
  defaults."color",
  0,
  false,
  false,
  false,
  0,
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Organization" AS organization
CROSS JOIN (VALUES
  ('Casual Leave', 'CL', 'Configurable casual leave policy', '#eab308'),
  ('Sick Leave', 'SL', 'Configurable sick leave policy', '#ef4444'),
  ('Earned Leave', 'EL', 'Configurable earned leave policy', '#3b82f6'),
  ('Unpaid Leave', 'LWP', 'Configurable unpaid leave policy', '#64748b'),
  ('Maternity Leave', 'ML', 'Configure according to organization policy', '#a855f7'),
  ('Paternity Leave', 'PL', 'Configure according to organization policy', '#06b6d4'),
  ('Compensatory Leave', 'COMP', 'Configurable compensatory leave policy', '#14b8a6')
) AS defaults("name", "code", "description", "color")
ON CONFLICT ("organizationId", "code") DO NOTHING;
