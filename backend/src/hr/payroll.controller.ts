import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import PDFDocument from 'pdfkit';
import {
  BulkSalaryAssignmentDto, CreatePayrollRunDto, CreateSalaryAssignmentDto, CreateSalaryComponentDto,
  CreateSalaryStructureDto, RecordAdjustmentDto, RecordPaymentDto, UpdatePayrollSettingsDto, UpdateSalaryComponentDto,
} from './payroll.dto.js';
import { PayrollService } from './payroll.service.js';

type PayrollRequest = Request & { user: AuthenticatedIdentity };

@Controller('hr/payroll')
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Permissions('payroll.manage')
export class PayrollController {
  constructor(private readonly payroll: PayrollService) {}
  @Get('overview') overview() { return this.payroll.overview(); }
  @Get('components') components() { return this.payroll.components(); }
  @Post('components') createComponent(@Body() input: CreateSalaryComponentDto, @Req() request: PayrollRequest) { return this.payroll.createComponent(input, request.user); }
  @Get('components/:id') async component(@Param('id', ParseUUIDPipe) id: string) {
    const component = (await this.payroll.components()).find((row) => row.id === id);
    if (!component) throw new BadRequestException('Salary component not found.');
    return component;
  }
  @Patch('components/:id') updateComponent(@Param('id', ParseUUIDPipe) id: string, @Body() input: UpdateSalaryComponentDto, @Req() request: PayrollRequest) { return this.payroll.updateComponent(id, input, request.user); }
  @Patch('components/:id/status') async updateComponentStatus(@Param('id', ParseUUIDPipe) id: string, @Body('isActive') isActive: boolean, @Req() request: PayrollRequest) {
    return this.payroll.setComponentStatus(id, isActive, request.user);
  }
  @Get('structures') structures() { return this.payroll.structures(); }
  @Post('structures') createStructure(@Body() input: CreateSalaryStructureDto, @Req() request: PayrollRequest) { return this.payroll.createStructure(input, request.user); }
  @Post('structures/preview') previewStructure(@Body() input: CreateSalaryStructureDto) {
    const gross = input.components.reduce((sum, component) => sum + (component.fixedAmount ?? 0), 0);
    return { grossSalary: gross.toFixed(2), estimatedNetSalary: gross.toFixed(2), currency: 'INR', employerContributionsNotDeducted: true };
  }
  @Get('assignments') assignments() { return this.payroll.assignments(); }
  @Post('assignments') createAssignment(@Body() input: CreateSalaryAssignmentDto, @Req() request: PayrollRequest) { return this.payroll.createAssignment(input, request.user); }
  @Post('assignments/bulk') bulkAssignments(@Body() input: BulkSalaryAssignmentDto, @Req() request: PayrollRequest) { return this.payroll.bulkAssignments(input, request.user); }
  @Get('employees/:id/salary-history') salaryHistory(@Param('id', ParseUUIDPipe) id: string) { return this.payroll.employeeSalaryHistory(id); }
  @Get('runs') runs() { return this.payroll.runs(); }
  @Post('runs') createRun(@Body() input: CreatePayrollRunDto, @Req() request: PayrollRequest) { return this.payroll.createRun(input, request.user); }
  @Get('runs/:id') getRun(@Param('id', ParseUUIDPipe) id: string) { return this.payroll.getRun(id); }
  @Post('runs/:id/calculate') calculate(@Param('id', ParseUUIDPipe) id: string, @Req() request: PayrollRequest) { return this.payroll.calculate(id, request.user); }
  @Post('runs/:id/recalculate') recalculate(@Param('id', ParseUUIDPipe) id: string, @Req() request: PayrollRequest) { return this.payroll.calculate(id, request.user); }
  @Patch('runs/:id/approve') approve(@Param('id', ParseUUIDPipe) id: string, @Req() request: PayrollRequest) { return this.payroll.approveRun(id, request.user); }
  @Patch('runs/:id/cancel') cancel(@Param('id', ParseUUIDPipe) id: string, @Req() request: PayrollRequest) { return this.payroll.cancelRun(id, request.user); }
  @Get('records/:id') record(@Param('id', ParseUUIDPipe) id: string) { return this.payroll.getRecord(id); }
  @Post('records/:id/adjustments') adjust(@Param('id', ParseUUIDPipe) id: string, @Body() input: RecordAdjustmentDto, @Req() request: PayrollRequest) { return this.payroll.adjustRecord(id, input, request.user); }
  @Post('records/:id/payments') payment(@Param('id', ParseUUIDPipe) id: string, @Body() input: RecordPaymentDto, @Req() request: PayrollRequest) { return this.payroll.recordPayment(id, input, request.user); }
  @Get('employees/:id/payroll-history') employeeHistory(@Param('id', ParseUUIDPipe) id: string) { return this.payroll.employeePayrollHistory(id); }
  @Get('records/:id/payslip') async payslip(@Param('id', ParseUUIDPipe) id: string, @Res() response: Response) {
    const record = await this.payroll.getRecord(id);
    if (!['APPROVED', 'PAID'].includes(record.status)) throw new BadRequestException('Final payslips are available only for approved or paid payroll.');
    response.setHeader('Content-Disposition', `attachment; filename="payslip-${record.employee.employeeCode}-${record.periodYear}-${record.periodMonth}.pdf"`);
    response.setHeader('Content-Type', 'application/pdf');
    const document = new PDFDocument({ margin: 50 });
    document.pipe(response);
    document.fontSize(20).text('AXIORA', { align: 'center' });
    document.moveDown();
    document.fontSize(12).text(`Payslip: ${record.employee.employeeCode}-${record.periodYear}-${String(record.periodMonth).padStart(2, '0')}`);
    document.text(`Employee: ${record.employee.firstName} ${record.employee.lastName}`);
    document.text(`Employee code: ${record.employee.employeeCode}`);
    document.text(`Department: ${record.department.name}`);
    document.text(`Designation: ${record.employee.designation}`);
    document.text(`Payroll period: ${record.periodMonth}/${record.periodYear}`);
    document.moveDown();
    document.text(`Eligible days: ${record.eligibleDays}`);
    document.text(`Paid days: ${record.paidDays}`);
    document.text(`Unpaid days: ${record.unpaidDays}`);
    document.text(`Overtime minutes: ${record.overtimeMinutes}`);
    document.moveDown();
    document.fontSize(14).text('Earnings and deductions');
    for (const component of record.components) document.fontSize(11).text(`${component.name}: INR ${component.amount}`);
    document.moveDown();
    document.fontSize(12).text(`Gross earnings: INR ${record.grossEarnings}`);
    document.text(`Total deductions: INR ${record.totalDeductions}`);
    document.fontSize(14).text(`Net salary: INR ${record.netSalary}`);
    document.moveDown();
    document.fontSize(9).text(`Generated: ${new Date().toISOString()}`);
    document.end();
  }
  @Get('settings') settings() { return this.payroll.settings(); }
  @Patch('settings') updateSettings(@Body() input: UpdatePayrollSettingsDto, @Req() request: PayrollRequest) { return this.payroll.updateSettings(input, request.user); }
  @Get('overtime') overtime() { return this.payroll.overtimeList(); }
  @Get('reports/summary') summary() { return this.payroll.reportsSummary(); }
  @Get('reports/department') department() { return this.payroll.reportsDepartment(); }
  @Get('reports/export') async exportReport(@Res() response: Response) {
    const rows = await this.payroll.reportsDepartment();
    const csv = ['Department,Gross Payroll,Deductions,Net Payroll', ...rows.map((row) => `"${row.departmentName}",${row.grossPayroll},${row.deductions},${row.netPayroll}`)].join('\n');
    response.setHeader('Content-Disposition', 'attachment; filename="payroll-report.csv"');
    return response.type('text/csv').send(csv);
  }
}
