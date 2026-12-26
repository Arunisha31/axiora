import { Module } from '@nestjs/common';
import { HrController } from './hr.controller.js';
import { AttendanceController } from './attendance.controller.js';
import { HrService } from './hr.service.js';
import { EmployeeService } from './employee.service.js';
import { DepartmentService } from './department.service.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { AttendanceService } from './attendance.service.js';
import { LeaveController } from './leave.controller.js';
import { LeaveService } from './leave.service.js';
import { ShiftController } from './shift.controller.js';
import { ShiftService } from './shift.service.js';
import { PayrollController } from './payroll.controller.js';
import { PayrollService } from './payroll.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  imports: [AuthModule],
  controllers: [HrController, AttendanceController, LeaveController, ShiftController, PayrollController, ReportsController],
  providers: [HrService, EmployeeService, DepartmentService, AttendanceService, LeaveService, ShiftService, HrOrganizationService, PayrollService, ReportsService],
})
export class HrModule {}
