import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import { CreateEmployeeDto, EmployeeListQueryDto, UpdateEmployeeDto, UpdateEmployeeStatusDto } from './employee.dto.js';
import { EmployeeService } from './employee.service.js';
import { HrService } from './hr.service.js';

@Controller('hr')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('employees.manage')
export class HrController {
  constructor(
    private readonly hr: HrService,
    private readonly employees: EmployeeService,
  ) {}

  @Get('overview')
  overview() {
    return this.hr.overview();
  }

  @Get('departments')
  departments() {
    return this.employees.departments();
  }

  @Get('employees')
  employeesList(@Query() query: EmployeeListQueryDto) {
    return this.employees.list(query);
  }

  @Get('employees/:id')
  employee(@Param('id', ParseUUIDPipe) id: string) {
    return this.employees.get(id);
  }

  @Post('employees')
  createEmployee(@Body() input: CreateEmployeeDto) {
    return this.employees.create(input);
  }

  @Patch('employees/:id')
  updateEmployee(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateEmployeeDto,
  ) {
    return this.employees.update(id, input);
  }

  @Patch('employees/:id/status')
  updateEmployeeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateEmployeeStatusDto,
  ) {
    return this.employees.updateStatus(id, input);
  }
}
