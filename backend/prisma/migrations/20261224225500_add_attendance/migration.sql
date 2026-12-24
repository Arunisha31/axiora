CREATE TYPE "AttendanceStatus" AS ENUM (
  'PRESENT',
  'ABSENT',
  'LATE',
  'HALF_DAY',
  'ON_LEAVE',
  'WEEK_OFF',
  'HOLIDAY'
);

CREATE TABLE "Attendance" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "attendanceDate" DATE NOT NULL,
  "checkInAt" TIMESTAMPTZ(3),
  "checkOutAt" TIMESTAMPTZ(3),
  "workingMinutes" INTEGER,
  "status" "AttendanceStatus" NOT NULL,
  "remarks" TEXT,
  "createdBy" TEXT NOT NULL,
  "updatedBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Attendance_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Attendance_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Attendance_organizationId_employeeId_attendanceDate_key"
  ON "Attendance"("organizationId", "employeeId", "attendanceDate");
CREATE INDEX "Attendance_organizationId_attendanceDate_status_idx"
  ON "Attendance"("organizationId", "attendanceDate", "status");
CREATE INDEX "Attendance_checkInAt_idx" ON "Attendance"("checkInAt");
CREATE INDEX "Attendance_checkOutAt_idx" ON "Attendance"("checkOutAt");
