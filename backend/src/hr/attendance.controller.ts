import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import {
  AttendanceActionDto,
  AttendanceDateQueryDto,
  AttendanceListQueryDto,
  BulkAttendanceDto,
  CreateAttendanceDto,
  EmployeeAttendanceQueryDto,
  UpdateAttendanceDto,
} from './attendance.dto.js';
import { AttendanceService } from './attendance.service.js';

type AttendanceRequest = Request & { user: AuthenticatedIdentity };

@Controller('hr')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('attendance.manage')
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get('attendance/overview')
  overview(@Query() query: AttendanceDateQueryDto) {
    return this.attendance.overview(query);
  }

  @Post('attendance/bulk')
  bulk(@Body() input: BulkAttendanceDto, @Req() request: AttendanceRequest) {
    return this.attendance.bulk(input, request.user);
  }

  @Post('attendance/check-in')
  checkIn(@Body() input: AttendanceActionDto, @Req() request: AttendanceRequest) {
    return this.attendance.checkIn(input, request.user);
  }

  @Post('attendance/check-out')
  checkOut(@Body() input: AttendanceActionDto, @Req() request: AttendanceRequest) {
    return this.attendance.checkOut(input, request.user);
  }

  @Get('attendance')
  list(@Query() query: AttendanceListQueryDto) {
    return this.attendance.list(query);
  }

  @Post('attendance')
  create(@Body() input: CreateAttendanceDto, @Req() request: AttendanceRequest) {
    return this.attendance.create(input, request.user);
  }

  @Get('employees/:employeeId/attendance')
  employeeAttendance(
    @Param('employeeId', ParseUUIDPipe) employeeId: string,
    @Query() query: EmployeeAttendanceQueryDto,
  ) {
    return this.attendance.employeeAttendance(employeeId, query);
  }

  @Get('employees/:employeeId/attendance/summary')
  employeeAttendanceSummary(
    @Param('employeeId', ParseUUIDPipe) employeeId: string,
    @Query() query: EmployeeAttendanceQueryDto,
  ) {
    return this.attendance.employeeSummary(employeeId, query);
  }

  @Get('attendance/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.attendance.get(id);
  }

  @Patch('attendance/:id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateAttendanceDto,
    @Req() request: AttendanceRequest,
  ) {
    return this.attendance.update(id, input, request.user);
  }
}
