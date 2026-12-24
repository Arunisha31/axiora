import { Module } from '@nestjs/common';
import { HrController } from './hr.controller.js';
import { AttendanceController } from './attendance.controller.js';
import { HrService } from './hr.service.js';
import { EmployeeService } from './employee.service.js';
import { DepartmentService } from './department.service.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { AttendanceService } from './attendance.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [HrController, AttendanceController],
  providers: [HrService, EmployeeService, DepartmentService, AttendanceService, HrOrganizationService],
})
export class HrModule {}
