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
  ApproveLeaveDto,
  CancelLeaveDto,
  CreateLeaveRequestDto,
  CreateLeaveTypeDto,
  LeaveAttendanceResolutionDto,
  LeaveBalanceAdjustDto,
  LeaveBalanceInitializeDto,
  LeaveBalanceListQueryDto,
  LeaveCalendarQueryDto,
  LeaveRequestListQueryDto,
  LeaveTypeListQueryDto,
  LeaveYearQueryDto,
  RejectLeaveDto,
  UpdateLeaveTypeDto,
  UpdateLeaveTypeStatusDto,
} from './leave.dto.js';
import { LeaveService } from './leave.service.js';

type LeaveRequest = Request & { user: AuthenticatedIdentity };

@Controller('hr')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('leave.manage')
export class LeaveController {
  constructor(private readonly leaves: LeaveService) {}

  @Get('leaves/overview')
  overview() {
    return this.leaves.overview();
  }

  @Get('leaves/calendar')
  calendar(@Query() query: LeaveCalendarQueryDto) {
    return this.leaves.calendar(query);
  }

  @Get('leaves')
  list(@Query() query: LeaveRequestListQueryDto) {
    return this.leaves.listRequests(query);
  }

  @Post('leaves')
  create(@Body() input: CreateLeaveRequestDto, @Req() request: LeaveRequest) {
    return this.leaves.createRequest(input, request.user);
  }

  @Patch('leaves/:id/approve')
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: ApproveLeaveDto,
    @Req() request: LeaveRequest,
  ) {
    return this.leaves.approve(id, input, request.user);
  }

  @Patch('leaves/:id/reject')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: RejectLeaveDto,
    @Req() request: LeaveRequest,
  ) {
    return this.leaves.reject(id, input, request.user);
  }

  @Patch('leaves/:id/cancel')
  cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: CancelLeaveDto,
    @Req() request: LeaveRequest,
  ) {
    return this.leaves.cancel(id, input, request.user);
  }

  @Patch('leaves/:id/attendance-conflicts/:date/resolve')
  resolveAttendanceConflict(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Body() input: LeaveAttendanceResolutionDto,
    @Req() request: LeaveRequest,
  ) {
    return this.leaves.resolveAttendanceConflict(id, date, input, request.user);
  }

  @Get('leave-types')
  listTypes(@Query() query: LeaveTypeListQueryDto) {
    return this.leaves.listTypes(query);
  }

  @Post('leave-types')
  createType(@Body() input: CreateLeaveTypeDto) {
    return this.leaves.createType(input);
  }

  @Patch('leave-types/:id')
  updateType(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateLeaveTypeDto,
  ) {
    return this.leaves.updateType(id, input);
  }

  @Patch('leave-types/:id/status')
  updateTypeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateLeaveTypeStatusDto,
  ) {
    return this.leaves.updateTypeStatus(id, input.isActive);
  }

  @Get('leave-balances')
  listBalances(@Query() query: LeaveBalanceListQueryDto) {
    return this.leaves.listBalances(query);
  }

  @Post('leave-balances/initialize')
  initializeBalances(
    @Body() input: LeaveBalanceInitializeDto,
    @Req() request: LeaveRequest,
  ) {
    return this.leaves.initializeBalances(input, request.user);
  }

  @Post('leave-balances/adjust')
  adjustBalance(
    @Body() input: LeaveBalanceAdjustDto,
    @Req() request: LeaveRequest,
  ) {
    return this.leaves.adjustBalance(input, request.user);
  }

  @Get('employees/:id/leaves')
  employeeLeaves(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LeaveRequestListQueryDto,
  ) {
    return this.leaves.employeeLeaveHistory(id, query);
  }

  @Get('employees/:id/leave-balances')
  employeeLeaveBalances(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: LeaveYearQueryDto,
  ) {
    return this.leaves.employeeLeaveBalances(id, query.year);
  }

  @Get('leaves/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.leaves.getRequest(id);
  }
}
