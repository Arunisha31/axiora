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
} from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard.js";
import { PermissionsGuard } from "../auth/permissions.guard.js";
import { Permissions } from "../auth/permissions.decorator.js";
import type { AuthenticatedIdentity } from "../auth/keycloak-jwt.strategy.js";
import {
  BulkShiftAssignmentDto,
  CreateShiftAssignmentDto,
  CreateShiftDto,
  CreateShiftRotationDto,
  EmployeeShiftHistoryQueryDto,
  PublishShiftRosterDto,
  ShiftDateRangeQueryDto,
  ShiftListQueryDto,
  ShiftRotationPreviewDto,
  UpdateShiftAssignmentDto,
  UpdateShiftDto,
  UpdateShiftStatusDto,
} from "./shift.dto.js";
import { ShiftService } from "./shift.service.js";

type ShiftRequest = Request & { user: AuthenticatedIdentity };

@Controller("hr")
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions("shift.manage")
export class ShiftController {
  constructor(private readonly shifts: ShiftService) {}

  @Get("shifts/overview")
  overview() {
    return this.shifts.overview();
  }

  @Get("shifts/roster")
  roster(@Query() query: ShiftDateRangeQueryDto) {
    return this.shifts.roster(query);
  }

  @Get("shifts/assignments")
  assignments(@Query() query: ShiftDateRangeQueryDto) {
    return this.shifts.listAssignments(query);
  }

  @Post("shifts/assignments")
  createAssignment(
    @Body() input: CreateShiftAssignmentDto,
    @Req() request: ShiftRequest,
  ) {
    return this.shifts.createAssignment(input, request.user);
  }

  @Post("shifts/assignments/bulk")
  bulkAssignments(
    @Body() input: BulkShiftAssignmentDto,
    @Req() request: ShiftRequest,
  ) {
    return this.shifts.createBulkAssignments(input, request.user);
  }

  @Patch("shifts/assignments/:id")
  updateAssignment(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: UpdateShiftAssignmentDto,
    @Req() request: ShiftRequest,
  ) {
    return this.shifts.updateAssignment(id, input, request.user);
  }

  @Post("shifts/roster/publish")
  publish(@Body() input: PublishShiftRosterDto, @Req() request: ShiftRequest) {
    return this.shifts.publishRoster(input, request.user);
  }

  @Get("shifts/rotations/preview")
  previewRotation(@Query() query: ShiftRotationPreviewDto) {
    return this.shifts.previewRotation(query);
  }

  @Get("shifts/rotations")
  rotations() {
    return this.shifts.listRotations();
  }

  @Post("shifts/rotations")
  createRotation(
    @Body() input: CreateShiftRotationDto,
    @Req() request: ShiftRequest,
  ) {
    return this.shifts.createRotation(input, request.user);
  }

  @Post("shifts/rotations/:id/generate")
  generateRotation(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() request: ShiftRequest,
  ) {
    return this.shifts.generateRotation(id, request.user);
  }

  @Get("shifts")
  list(@Query() query: ShiftListQueryDto) {
    return this.shifts.listShifts(query);
  }

  @Post("shifts")
  create(@Body() input: CreateShiftDto, @Req() request: ShiftRequest) {
    return this.shifts.createShift(input, request.user);
  }

  @Get("employees/:employeeId/shifts")
  employeeHistory(
    @Param("employeeId", ParseUUIDPipe) employeeId: string,
    @Query() query: EmployeeShiftHistoryQueryDto,
  ) {
    return this.shifts.employeeShiftHistory(employeeId, query);
  }

  @Get("shifts/:id")
  get(@Param("id", ParseUUIDPipe) id: string) {
    return this.shifts.getShift(id);
  }

  @Patch("shifts/:id")
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: UpdateShiftDto,
    @Req() request: ShiftRequest,
  ) {
    return this.shifts.updateShift(id, input, request.user);
  }

  @Patch("shifts/:id/status")
  status(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: UpdateShiftStatusDto,
    @Req() request: ShiftRequest,
  ) {
    return this.shifts.setShiftStatus(id, input.isActive, request.user);
  }
}
