import { Module } from '@nestjs/common';
import { HrController } from './hr.controller.js';
import { HrService } from './hr.service.js';
import { EmployeeService } from './employee.service.js';
import { DepartmentService } from './department.service.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [HrController],
  providers: [HrService, EmployeeService, DepartmentService, HrOrganizationService],
})
export class HrModule {}
