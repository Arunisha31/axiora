-- CreateEnum
CREATE TYPE "ShiftPeriod" AS ENUM ('MORNING', 'EVENING', 'NIGHT', 'GENERAL');

-- CreateEnum
CREATE TYPE "ShiftScheduleStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SUPERSEDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShiftAssignmentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'SUPERSEDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ShiftRotationStatus" AS ENUM ('DRAFT', 'GENERATED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LeaveCalculationMethod" AS ENUM ('CALENDAR_DAYS', 'SHIFT_WORKING_DAYS');

-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "earlyDepartureMinutes" INTEGER,
ADD COLUMN     "expectedWorkingMinutes" INTEGER,
ADD COLUMN     "lateMinutes" INTEGER,
ADD COLUMN     "manuallyCorrected" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "shiftScheduleId" TEXT;

-- AlterTable
ALTER TABLE "LeaveRequest" ADD COLUMN     "calculationMethod" "LeaveCalculationMethod" NOT NULL DEFAULT 'CALENDAR_DAYS';

-- CreateTable
CREATE TABLE "LeaveRequestYearAllocation" (
    "id" TEXT NOT NULL,
    "leaveRequestId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "requestedDays" DECIMAL(7,2) NOT NULL,

    CONSTRAINT "LeaveRequestYearAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "period" "ShiftPeriod" NOT NULL DEFAULT 'GENERAL',
    "description" TEXT,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "breakMinutes" INTEGER NOT NULL DEFAULT 0,
    "expectedWorkingMinutes" INTEGER NOT NULL,
    "lateGraceMinutes" INTEGER NOT NULL DEFAULT 0,
    "earlyDepartureGraceMinutes" INTEGER NOT NULL DEFAULT 0,
    "minimumHalfDayMinutes" INTEGER NOT NULL,
    "isOvernight" BOOLEAN NOT NULL DEFAULT false,
    "color" TEXT NOT NULL DEFAULT '#18a7ae',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isLatest" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftAssignment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "rotationId" TEXT,
    "replacesAssignmentId" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "workingDays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5, 6]::INTEGER[],
    "weeklyOffDays" INTEGER[] DEFAULT ARRAY[0]::INTEGER[],
    "status" "ShiftAssignmentStatus" NOT NULL DEFAULT 'DRAFT',
    "remarks" TEXT,
    "changeReason" TEXT,
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "publishedBy" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftSchedule" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "shiftDate" DATE NOT NULL,
    "shiftName" TEXT NOT NULL,
    "shiftCode" TEXT NOT NULL,
    "period" "ShiftPeriod" NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "breakMinutes" INTEGER NOT NULL,
    "expectedWorkingMinutes" INTEGER NOT NULL,
    "lateGraceMinutes" INTEGER NOT NULL,
    "earlyDepartureGraceMinutes" INTEGER NOT NULL,
    "minimumHalfDayMinutes" INTEGER NOT NULL,
    "isOvernight" BOOLEAN NOT NULL,
    "isWeeklyOff" BOOLEAN NOT NULL DEFAULT false,
    "status" "ShiftScheduleStatus" NOT NULL DEFAULT 'DRAFT',
    "leaveConflictReason" TEXT,
    "leaveConflictResolvedBy" TEXT,
    "publishedBy" TEXT,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftRotation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "workingDays" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5, 6]::INTEGER[],
    "weeklyOffDays" INTEGER[] DEFAULT ARRAY[0]::INTEGER[],
    "status" "ShiftRotationStatus" NOT NULL DEFAULT 'DRAFT',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShiftRotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftRotationPattern" (
    "id" TEXT NOT NULL,
    "rotationId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "durationDays" INTEGER NOT NULL,

    CONSTRAINT "ShiftRotationPattern_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShiftRotationMember" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "rotationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,

    CONSTRAINT "ShiftRotationMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LeaveRequestYearAllocation_leaveRequestId_year_key" ON "LeaveRequestYearAllocation"("leaveRequestId", "year");

-- CreateIndex
CREATE INDEX "Shift_organizationId_isLatest_isActive_idx" ON "Shift"("organizationId", "isLatest", "isActive");

-- CreateIndex
CREATE INDEX "Shift_organizationId_period_isActive_idx" ON "Shift"("organizationId", "period", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Shift_organizationId_code_version_key" ON "Shift"("organizationId", "code", "version");

-- CreateIndex
CREATE INDEX "ShiftAssignment_organizationId_employeeId_startDate_endDate_idx" ON "ShiftAssignment"("organizationId", "employeeId", "startDate", "endDate", "status");

-- CreateIndex
CREATE INDEX "ShiftAssignment_organizationId_departmentId_startDate_statu_idx" ON "ShiftAssignment"("organizationId", "departmentId", "startDate", "status");

-- CreateIndex
CREATE INDEX "ShiftAssignment_shiftId_status_idx" ON "ShiftAssignment"("shiftId", "status");

-- CreateIndex
CREATE INDEX "ShiftAssignment_rotationId_idx" ON "ShiftAssignment"("rotationId");

-- CreateIndex
CREATE INDEX "ShiftAssignment_replacesAssignmentId_idx" ON "ShiftAssignment"("replacesAssignmentId");

-- CreateIndex
CREATE INDEX "ShiftSchedule_organizationId_employeeId_shiftDate_status_idx" ON "ShiftSchedule"("organizationId", "employeeId", "shiftDate", "status");

-- CreateIndex
CREATE INDEX "ShiftSchedule_organizationId_departmentId_shiftDate_status_idx" ON "ShiftSchedule"("organizationId", "departmentId", "shiftDate", "status");

-- CreateIndex
CREATE INDEX "ShiftSchedule_organizationId_shiftId_shiftDate_status_idx" ON "ShiftSchedule"("organizationId", "shiftId", "shiftDate", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftSchedule_assignmentId_shiftDate_key" ON "ShiftSchedule"("assignmentId", "shiftDate");

-- CreateIndex
CREATE INDEX "ShiftRotation_organizationId_status_startDate_idx" ON "ShiftRotation"("organizationId", "status", "startDate");

-- CreateIndex
CREATE INDEX "ShiftRotationPattern_shiftId_idx" ON "ShiftRotationPattern"("shiftId");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftRotationPattern_rotationId_sequence_key" ON "ShiftRotationPattern"("rotationId", "sequence");

-- CreateIndex
CREATE INDEX "ShiftRotationMember_organizationId_employeeId_idx" ON "ShiftRotationMember"("organizationId", "employeeId");

-- CreateIndex
CREATE INDEX "ShiftRotationMember_organizationId_departmentId_idx" ON "ShiftRotationMember"("organizationId", "departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "ShiftRotationMember_rotationId_employeeId_key" ON "ShiftRotationMember"("rotationId", "employeeId");

-- CreateIndex
CREATE INDEX "Attendance_shiftScheduleId_idx" ON "Attendance"("shiftScheduleId");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_shiftScheduleId_fkey" FOREIGN KEY ("shiftScheduleId") REFERENCES "ShiftSchedule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequestYearAllocation" ADD CONSTRAINT "LeaveRequestYearAllocation_leaveRequestId_fkey" FOREIGN KEY ("leaveRequestId") REFERENCES "LeaveRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_rotationId_fkey" FOREIGN KEY ("rotationId") REFERENCES "ShiftRotation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftAssignment" ADD CONSTRAINT "ShiftAssignment_replacesAssignmentId_fkey" FOREIGN KEY ("replacesAssignmentId") REFERENCES "ShiftAssignment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSchedule" ADD CONSTRAINT "ShiftSchedule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSchedule" ADD CONSTRAINT "ShiftSchedule_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "ShiftAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSchedule" ADD CONSTRAINT "ShiftSchedule_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSchedule" ADD CONSTRAINT "ShiftSchedule_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftSchedule" ADD CONSTRAINT "ShiftSchedule_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftRotation" ADD CONSTRAINT "ShiftRotation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftRotationPattern" ADD CONSTRAINT "ShiftRotationPattern_rotationId_fkey" FOREIGN KEY ("rotationId") REFERENCES "ShiftRotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftRotationPattern" ADD CONSTRAINT "ShiftRotationPattern_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftRotationMember" ADD CONSTRAINT "ShiftRotationMember_rotationId_fkey" FOREIGN KEY ("rotationId") REFERENCES "ShiftRotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftRotationMember" ADD CONSTRAINT "ShiftRotationMember_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftRotationMember" ADD CONSTRAINT "ShiftRotationMember_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShiftRotationMember" ADD CONSTRAINT "ShiftRotationMember_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Preserve the existing calendar-day leave allocation behavior for requests created before shift-aware calculation.
INSERT INTO "LeaveRequestYearAllocation" ("id", "leaveRequestId", "year", "requestedDays")
SELECT
    gen_random_uuid()::text,
    leave_request."id",
    EXTRACT(YEAR FROM leave_day.day)::INTEGER,
    SUM(CASE WHEN leave_request."isHalfDay" THEN 0.5 ELSE 1 END)::DECIMAL(7, 2)
FROM "LeaveRequest" AS leave_request
CROSS JOIN LATERAL generate_series(
    leave_request."startDate",
    leave_request."endDate",
    INTERVAL '1 day'
) AS leave_day(day)
GROUP BY leave_request."id", EXTRACT(YEAR FROM leave_day.day);
