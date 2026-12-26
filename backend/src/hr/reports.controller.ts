import { Body, Controller, Get, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import { CustomReportDto, ReportExportDto, ReportQueryDto } from './reports.dto.js';
import { ReportsService } from './reports.service.js';

type ReportsRequest = Request & { user: AuthenticatedIdentity };

@Controller('hr/reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('hr.reports.view')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('overview') overview(@Query() query: ReportQueryDto) { return this.reports.overview(query); }
  @Get('workforce') workforce(@Query() query: ReportQueryDto) { return this.reports.workforce(query); }
  @Get('departments') departments(@Query() query: ReportQueryDto) { return this.reports.departments(query); }
  @Get('attendance') attendance(@Query() query: ReportQueryDto) { return this.reports.attendance(query); }
  @Get('leaves') leaves(@Query() query: ReportQueryDto) { return this.reports.leaves(query); }
  @Get('shifts') shifts(@Query() query: ReportQueryDto) { return this.reports.shifts(query); }
  @Get('payroll')
  @Permissions('payroll.manage')
  payroll(@Query() query: ReportQueryDto) { return this.reports.payroll(query); }
  @Get('trends') trends(@Query() query: ReportQueryDto) { return this.reports.trendsApi(query); }
  @Get('metadata') metadata() { return this.reports.metadata(); }
  @Post('custom') custom(@Body() input: CustomReportDto, @Req() request: ReportsRequest) { return this.reports.custom(input, request.user); }
  @Post('export') exportReport(@Body() input: ReportExportDto, @Req() request: ReportsRequest, @Res() response: Response) {
    return this.reports.exportReport(input, request.user, response);
  }
}
