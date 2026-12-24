import { Module } from '@nestjs/common';
import { HrController } from './hr.controller.js';
import { HrService } from './hr.service.js';
import { EmployeeService } from './employee.service.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [AuthModule],
  controllers: [HrController],
  providers: [HrService, EmployeeService, HrOrganizationService],
})
export class HrModule {}
