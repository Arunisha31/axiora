import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import {
  CreateDepartmentDto,
  DepartmentListQueryDto,
  UpdateDepartmentDto,
  UpdateDepartmentStatusDto,
} from './department.dto.js';
import { DepartmentService } from './department.service.js';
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
    private readonly departments: DepartmentService,
  ) {}

  @Get('overview')
  overview() {
    return this.hr.overview();
  }

  @Get('departments')
  departmentsList(@Query() query: DepartmentListQueryDto) {
    const hasManagementQuery = Object.values(query).some((value) => value !== undefined);
    return hasManagementQuery ? this.departments.list(query) : this.employees.departments();
  }

  @Get('departments/:id/employees')
  departmentEmployees(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EmployeeListQueryDto,
  ) {
    return this.departments.employeesInDepartment(id, query);
  }

  @Get('departments/:id/overview')
  departmentOverview(@Param('id', ParseUUIDPipe) id: string) {
    return this.departments.overview(id);
  }

  @Get('departments/:id')
  department(@Param('id', ParseUUIDPipe) id: string) {
    return this.departments.get(id);
  }

  @Post('departments')
  createDepartment(@Body() input: CreateDepartmentDto) {
    return this.departments.create(input);
  }

  @Patch('departments/:id')
  updateDepartment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateDepartmentDto,
  ) {
    return this.departments.update(id, input);
  }

  @Patch('departments/:id/status')
  updateDepartmentStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateDepartmentStatusDto,
  ) {
    return this.departments.updateStatus(id, input.status);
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
