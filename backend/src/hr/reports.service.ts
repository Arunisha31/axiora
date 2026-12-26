import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import { permissionsForRoles } from '../auth/rbac.js';
import { HrOrganizationService } from './hr-organization.service.js';
import { CustomReportDto, ReportExportDto, ReportQueryDto } from './reports.dto.js';

const formula = /^\s*[=+@-]/;
const safeCell = (value: unknown): unknown =>
  typeof value === 'string' && formula.test(value) ? `'${value}` : value;

function dateRange(query: ReportQueryDto) {
  const start = query.startDate ? new Date(`${query.startDate.slice(0, 10)}T00:00:00.000Z`) : null;
  const end = query.endDate ? new Date(`${query.endDate.slice(0, 10)}T23:59:59.999Z`) : null;
  if (start && end && start > end) throw new BadRequestException('Start date cannot be after end date.');
  if (start && end && end.getTime() - start.getTime() > 366 * 86400000) throw new BadRequestException('Report date range cannot exceed 366 days.');
  return { start, end };
}

const metadata = {
  employee: ['employeeCode', 'name', 'department', 'designation', 'employmentStatus', 'employmentType', 'joiningDate'],
  department: ['departmentName', 'departmentHead', 'totalEmployees', 'activeEmployees'],
  attendance: ['date', 'employeeCode', 'employeeName', 'department', 'status', 'workingMinutes', 'manuallyCorrected'],
  leave: ['employeeCode', 'employeeName', 'department', 'leaveType', 'startDate', 'endDate', 'requestedDays', 'status', 'isPaid'],
  shift: ['shiftDate', 'employeeCode', 'employeeName', 'department', 'shiftName', 'period', 'scheduledMinutes', 'status', 'isOvernight'],
  payroll: ['period', 'employeeCode', 'employeeName', 'department', 'grossEarnings', 'totalDeductions', 'netSalary', 'status'],
};

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService, private readonly organization: HrOrganizationService) {}

  async overview(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateRange(query);
    const periodStart = start ?? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const periodEnd = end ?? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1));
    const employeeWhere: Prisma.EmployeeWhereInput = {
      organizationId,
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.employeeId ? { id: query.employeeId } : {}),
    };
    const [total, active, inactive, terminated, newJoiners, departments, attendance, leaveCount, publishedSchedules] = await Promise.all([
      this.prisma.employee.count({ where: employeeWhere }),
      this.prisma.employee.count({ where: { ...employeeWhere, employmentStatus: 'ACTIVE' } }),
      this.prisma.employee.count({ where: { ...employeeWhere, employmentStatus: 'INACTIVE' } }),
      this.prisma.employee.count({ where: { ...employeeWhere, employmentStatus: 'TERMINATED' } }),
      this.prisma.employee.count({ where: { ...employeeWhere, joiningDate: { gte: periodStart, lt: periodEnd } } }),
      this.prisma.department.findMany({ where: { organizationId, ...(query.departmentId ? { id: query.departmentId } : {}) }, select: { id: true, name: true, _count: { select: { employees: true } } } }),
      this.prisma.attendance.findMany({ where: { organizationId, attendanceDate: { gte: periodStart, lt: periodEnd }, ...(query.departmentId ? { employee: { departmentId: query.departmentId } } : {}), ...(query.employeeId ? { employeeId: query.employeeId } : {}) }, select: { status: true } }),
      this.prisma.leaveRequest.count({ where: { organizationId, status: 'APPROVED', startDate: { lt: periodEnd }, endDate: { gte: periodStart }, ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.employeeId ? { employeeId: query.employeeId } : {}) } }),
      this.prisma.shiftSchedule.count({ where: { organizationId, status: 'PUBLISHED', shiftDate: { gte: periodStart, lt: periodEnd }, ...(query.departmentId ? { departmentId: query.departmentId } : {}), ...(query.employeeId ? { employeeId: query.employeeId } : {}) } }),
    ]);
    const present = attendance.filter((row) => ['PRESENT', 'LATE'].includes(row.status)).length;
    const half = attendance.filter((row) => row.status === 'HALF_DAY').length;
    const attendancePercentage = attendance.length ? Number((((present + half * 0.5) / attendance.length) * 100).toFixed(2)) : 0;
    const absent = attendance.filter((row) => row.status === 'ABSENT').length;
    const absenteeismRate = attendance.length ? Number(((absent / attendance.length) * 100).toFixed(2)) : 0;
    const eligibleSchedule = await this.prisma.employee.count({ where: employeeWhere });
    const shiftCoverage = eligibleSchedule ? Number(((publishedSchedules / eligibleSchedule) * 100).toFixed(2)) : 0;
    const overtime = await this.prisma.overtimeApproval.aggregate({ where: { organizationId, status: 'APPROVED', attendanceDate: { gte: periodStart, lt: periodEnd } }, _sum: { minutes: true } });
    const payroll = await this.prisma.payrollRun.aggregate({ where: { organizationId, status: { in: ['APPROVED', 'PAID'] }, year: periodStart.getUTCFullYear(), month: periodStart.getUTCMonth() + 1 }, _sum: { netPayroll: true } });
    const beginHeadcount = await this.prisma.employee.count({ where: { ...employeeWhere, joiningDate: { lt: periodStart } } });
    const turnoverDenominator = (beginHeadcount + total) / 2;
    return {
      period: { startDate: periodStart.toISOString().slice(0, 10), endDate: periodEnd.toISOString().slice(0, 10) },
      statistics: {
        totalEmployees: total, activeEmployees: active, inactiveEmployees: inactive, terminatedEmployees: terminated,
        newEmployeesThisMonth: newJoiners, averageAttendancePercentage: attendancePercentage, absenteeismRate,
        leaveUtilizationRequests: leaveCount, shiftCoveragePercentage: shiftCoverage,
        approvedOvertimeHours: Number(((overtime._sum.minutes ?? 0) / 60).toFixed(2)),
        monthlyPayrollExpenditure: payroll._sum.netPayroll?.toFixed(2) ?? '0.00',
        workforceTurnoverRate: turnoverDenominator ? Number(((terminated / turnoverDenominator) * 100).toFixed(2)) : 0,
      },
      departmentDistribution: departments.map((row) => ({ departmentId: row.id, departmentName: row.name, count: row._count.employees })),
      formulas: {
        attendancePercentage: '(PRESENT + LATE + 0.5*HALF_DAY)/count(marked records)*100',
        absenteeismRate: 'ABSENT/count(marked records)*100',
        turnoverRate: 'TERMINATED/((beginning headcount + ending headcount)/2)*100',
        shiftCoveragePercentage: 'published schedules/eligible employees*100',
      },
      trends: await this.trends(organizationId, periodEnd),
    };
  }

  async workforce(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateRange(query);
    const where: Prisma.EmployeeWhereInput = {
      organizationId,
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.employeeId ? { id: query.employeeId } : {}),
      ...(query.employmentStatus ? { employmentStatus: query.employmentStatus as Prisma.EnumEmploymentStatusFilter } : {}),
      ...(query.employmentType ? { employmentType: query.employmentType as Prisma.EnumEmploymentTypeFilter } : {}),
      ...(start || end ? { joiningDate: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
    };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const [rows, total, statusRows, typeRows, departmentRows] = await Promise.all([
      this.prisma.employee.findMany({ where, include: { department: true }, orderBy: query.sortBy === 'employeeCode' ? { employeeCode: query.sortOrder ?? 'asc' } : { firstName: query.sortOrder ?? 'asc' }, skip: (page - 1) * pageSize, take: pageSize }),
      this.prisma.employee.count({ where }),
      this.prisma.employee.groupBy({ by: ['employmentStatus'], where, _count: { _all: true } }),
      this.prisma.employee.groupBy({ by: ['employmentType'], where, _count: { _all: true } }),
      this.prisma.employee.groupBy({ by: ['departmentId'], where, _count: { _all: true } }),
    ]);
    const departments = await this.prisma.department.findMany({ where: { id: { in: departmentRows.map((row) => row.departmentId) } }, select: { id: true, name: true } });
    const names = new Map(departments.map((row) => [row.id, row.name]));
    return {
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      summary: {
        headcount: total,
        employmentStatuses: statusRows.map((row) => ({ status: row.employmentStatus, count: row._count._all })),
        employmentTypes: typeRows.map((row) => ({ type: row.employmentType, count: row._count._all })),
        departments: departmentRows.map((row) => ({ departmentId: row.departmentId, departmentName: names.get(row.departmentId) ?? 'Unknown', count: row._count._all })),
      },
      data: rows.map((row) => ({
        employeeCode: row.employeeCode, name: `${row.firstName} ${row.lastName}`, department: row.department.name,
        designation: row.designation, employmentStatus: row.employmentStatus, employmentType: row.employmentType,
        joiningDate: row.joiningDate.toISOString().slice(0, 10),
      })),
    };
  }

  async departments(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateRange(query);
    const periodStart = start ?? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const periodEnd = end ?? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1));
    const rows = await this.prisma.department.findMany({ where: { organizationId, isActive: true, ...(query.departmentId ? { id: query.departmentId } : {}) }, include: { headEmployee: true, employees: true } });
    const result = [];
    for (const department of rows) {
      const employeeIds = department.employees.map((employee) => employee.id);
      const [attendance, leave, schedules, overtime, payroll] = await Promise.all([
        this.prisma.attendance.findMany({ where: { organizationId, employeeId: { in: employeeIds }, attendanceDate: { gte: periodStart, lt: periodEnd } }, select: { status: true } }),
        this.prisma.leaveRequest.count({ where: { organizationId, departmentId: department.id, status: 'APPROVED', startDate: { lt: periodEnd }, endDate: { gte: periodStart } } }),
        this.prisma.shiftSchedule.findMany({ where: { organizationId, departmentId: department.id, status: 'PUBLISHED', shiftDate: { gte: periodStart, lt: periodEnd } }, select: { isWeeklyOff: true } }),
        this.prisma.overtimeApproval.aggregate({ where: { organizationId, employeeId: { in: employeeIds }, status: 'APPROVED', attendanceDate: { gte: periodStart, lt: periodEnd } }, _sum: { minutes: true } }),
        this.prisma.payrollRecord.aggregate({ where: { organizationId, departmentId: department.id, periodYear: periodStart.getUTCFullYear(), periodMonth: periodStart.getUTCMonth() + 1, status: { in: ['APPROVED', 'PAID'] } }, _sum: { netSalary: true } }),
      ]);
      const present = attendance.filter((row) => ['PRESENT', 'LATE'].includes(row.status)).length;
      const half = attendance.filter((row) => row.status === 'HALF_DAY').length;
      const attendancePercentage = attendance.length ? Number((((present + half * 0.5) / attendance.length) * 100).toFixed(2)) : 0;
      const scheduled = schedules.filter((row) => !row.isWeeklyOff).length;
      result.push({
        departmentId: department.id, departmentName: department.name,
        departmentHead: department.headEmployee ? `${department.headEmployee.firstName} ${department.headEmployee.lastName}` : null,
        totalEmployees: department.employees.length,
        activeEmployees: department.employees.filter((row) => row.employmentStatus === 'ACTIVE').length,
        attendancePercentage, employeesOnLeave: leave, scheduledWorkforce: scheduled,
        unassignedEmployees: Math.max(0, department.employees.length - scheduled),
        approvedOvertimeHours: Number(((overtime._sum.minutes ?? 0) / 60).toFixed(2)),
        payrollExpenditure: payroll._sum.netSalary?.toFixed(2) ?? '0.00',
      });
    }
    return { data: result };
  }

  async attendance(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateRange(query);
    const where: Prisma.AttendanceWhereInput = {
      organizationId,
      ...(start || end ? { attendanceDate: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
      ...(query.departmentId ? { employee: { departmentId: query.departmentId } } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
    };
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 25;
    const [rows, total] = await Promise.all([
      this.prisma.attendance.findMany({ where, include: { employee: { include: { department: true } } }, orderBy: [{ attendanceDate: 'desc' }, { employee: { employeeCode: 'asc' } }], skip: (page - 1) * pageSize, take: pageSize }),
      this.prisma.attendance.count({ where }),
    ]);
    return {
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      data: rows.map((row) => ({ date: row.attendanceDate.toISOString().slice(0, 10), employeeCode: row.employee.employeeCode, employeeName: `${row.employee.firstName} ${row.employee.lastName}`, department: row.employee.department.name, status: row.status, workingMinutes: row.workingMinutes ?? 0, lateMinutes: row.lateMinutes ?? 0, earlyDepartureMinutes: row.earlyDepartureMinutes ?? 0, manuallyCorrected: row.manuallyCorrected })),
      unmarkedAttendanceNotClassifiedAsAbsent: true,
    };
  }

  async leaves(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateRange(query);
    const where: Prisma.LeaveRequestWhereInput = {
      organizationId,
      ...(start || end ? { startDate: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.leaveTypeId ? { leaveTypeId: query.leaveTypeId } : {}),
    };
    const [rows, statusRows, paidRows] = await Promise.all([
      this.prisma.leaveRequest.findMany({ where, include: { employee: { include: { department: true } }, leaveType: true }, orderBy: { startDate: 'desc' }, take: query.pageSize ?? 25 }),
      this.prisma.leaveRequest.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.leaveRequest.groupBy({ by: ['isPaid'], where, _count: { _all: true } }),
    ]);
    return {
      summary: {
        statuses: statusRows.map((row) => ({ status: row.status, count: row._count._all })),
        paid: paidRows.map((row) => ({ isPaid: row.isPaid, count: row._count._all })),
      },
      data: rows.map((row) => ({
        employeeCode: row.employee.employeeCode, employeeName: `${row.employee.firstName} ${row.employee.lastName}`,
        department: row.employee.department.name, leaveType: row.leaveType.name, startDate: row.startDate.toISOString().slice(0, 10),
        endDate: row.endDate.toISOString().slice(0, 10), requestedDays: row.requestedDays.toFixed(2), status: row.status, isPaid: row.isPaid,
      })),
    };
  }

  async shifts(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateRange(query);
    const where: Prisma.ShiftScheduleWhereInput = {
      organizationId,
      status: 'PUBLISHED',
      ...(start || end ? { shiftDate: { ...(start ? { gte: start } : {}), ...(end ? { lte: end } : {}) } } : {}),
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
      ...(query.shiftId ? { shiftId: query.shiftId } : {}),
    };
    const [rows, periodRows] = await Promise.all([
      this.prisma.shiftSchedule.findMany({ where, include: { employee: { include: { department: true } }, shift: true }, orderBy: { shiftDate: 'desc' }, take: query.pageSize ?? 25 }),
      this.prisma.shiftSchedule.groupBy({ by: ['period'], where, _count: { _all: true } }),
    ]);
    return {
      summary: { periodDistribution: periodRows.map((row) => ({ period: row.period, count: row._count._all })), publishedSchedulesOnly: true },
      data: rows.map((row) => ({
        shiftDate: row.shiftDate.toISOString().slice(0, 10), employeeCode: row.employee.employeeCode,
        employeeName: `${row.employee.firstName} ${row.employee.lastName}`, department: row.employee.department.name,
        shiftName: row.shiftName, period: row.period, scheduledMinutes: row.expectedWorkingMinutes,
        status: row.status, isOvernight: row.isOvernight, isWeeklyOff: row.isWeeklyOff,
      })),
    };
  }

  async payroll(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { start, end } = dateRange(query);
    const periodStart = start ?? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
    const periodEnd = end ?? new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1));
    const where: Prisma.PayrollRecordWhereInput = {
      organizationId,
      status: { in: ['APPROVED', 'PAID'] },
      periodYear: { gte: periodStart.getUTCFullYear(), lte: periodEnd.getUTCFullYear() },
      ...(query.departmentId ? { departmentId: query.departmentId } : {}),
      ...(query.employeeId ? { employeeId: query.employeeId } : {}),
    };
    const [rows, aggregate] = await Promise.all([
      this.prisma.payrollRecord.findMany({ where, include: { employee: true, department: true }, orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }], take: query.pageSize ?? 100 }),
      this.prisma.payrollRecord.aggregate({ where, _sum: { grossEarnings: true, totalEarnings: true, totalDeductions: true, netSalary: true }, _count: { _all: true } }),
    ]);
    return {
      finalizedOnly: true,
      summary: {
        recordCount: aggregate._count._all,
        grossPayroll: aggregate._sum.grossEarnings?.toFixed(2) ?? '0.00',
        totalEarnings: aggregate._sum.totalEarnings?.toFixed(2) ?? '0.00',
        totalDeductions: aggregate._sum.totalDeductions?.toFixed(2) ?? '0.00',
        netPayroll: aggregate._sum.netSalary?.toFixed(2) ?? '0.00',
      },
      data: rows.map((row) => ({
        period: `${row.periodYear}-${String(row.periodMonth).padStart(2, '0')}`,
        employeeCode: row.employee.employeeCode, employeeName: `${row.employee.firstName} ${row.employee.lastName}`,
        department: row.department.name, grossEarnings: row.grossEarnings.toFixed(2),
        totalDeductions: row.totalDeductions.toFixed(2), netSalary: row.netSalary.toFixed(2), status: row.status,
      })),
    };
  }

  private async trends(organizationId: string, end: Date) {
    const rows = [];
    for (let offset = 11; offset >= 0; offset--) {
      const date = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - offset, 1));
      const year = date.getUTCFullYear();
      const month = date.getUTCMonth() + 1;
      const [joiners, payroll] = await Promise.all([
        this.prisma.employee.count({ where: { organizationId, joiningDate: { gte: date, lt: new Date(Date.UTC(year, month, 1)) } } }),
        this.prisma.payrollRun.aggregate({ where: { organizationId, status: { in: ['APPROVED', 'PAID'] }, year, month }, _sum: { netPayroll: true } }),
      ]);
      rows.push({ year, month, joiners, payrollExpenditure: payroll._sum.netPayroll?.toFixed(2) ?? '0.00' });
    }
    return rows;
  }

  async trendsApi(query: ReportQueryDto) {
    const organizationId = await this.organization.getOrganizationId();
    const { end } = dateRange(query);
    return this.trends(organizationId, end ?? new Date());
  }

  metadata() { return metadata; }

  private requirePayrollPermission(category: string, user: AuthenticatedIdentity) {
    if (category === 'payroll' && !permissionsForRoles(user.roles).includes('payroll.manage')) {
      throw new ForbiddenException('Payroll report permission required.');
    }
  }

  async custom(input: CustomReportDto, user: AuthenticatedIdentity) {
    this.requirePayrollPermission(input.category, user);
    const allowlist = metadata[input.category];
    const invalid = input.fields.filter((field) => !allowlist.includes(field));
    if (invalid.length) throw new BadRequestException(`Unsupported report fields: ${invalid.join(', ')}`);
    let result: Record<string, unknown>[] = [];
    if (input.category === 'employee') result = (await this.workforce(input)).data as unknown as Record<string, unknown>[];
    else if (input.category === 'department') result = (await this.departments(input)).data as unknown as Record<string, unknown>[];
    else if (input.category === 'attendance') result = (await this.attendance(input)).data as unknown as Record<string, unknown>[];
    else if (input.category === 'leave') result = (await this.leaves(input)).data as unknown as Record<string, unknown>[];
    else if (input.category === 'shift') result = (await this.shifts(input)).data as unknown as Record<string, unknown>[];
    else result = (await this.payroll(input)).data as unknown as Record<string, unknown>[];
    return { fields: input.fields, data: result.map((row) => Object.fromEntries(input.fields.map((field) => [field, safeCell(row[field] ?? '')]))) };
  }

  async exportReport(input: ReportExportDto, user: AuthenticatedIdentity, response: Response) {
    this.requirePayrollPermission(input.category, user);
    const report = await this.custom(input, user);
    const title = input.title || `${input.category} report`;
    const range = `${input.startDate ?? 'Any'} to ${input.endDate ?? 'Any'}`;
    const rows = report.data;
    if (input.format === 'csv') {
      const escape = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
      const csv = [
        `"AXIORA - ${title}"`, '"Organization report"', `"Date range: ${range}"`, `"Generated: ${new Date().toISOString()}"`,
        input.fields.map(escape).join(','), ...rows.map((row) => input.fields.map((field) => escape(row[field])).join(',')),
      ].join('\n');
      response.setHeader('Content-Disposition', `attachment; filename="${input.category}-report.csv"`);
      response.setHeader('Content-Type', 'text/csv');
      return response.send(csv);
    }
    if (input.format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(title.slice(0, 31));
      sheet.addRow(['AXIORA', title]);
      sheet.addRow([`Date range: ${range}`]);
      sheet.addRow([`Generated: ${new Date().toISOString()}`]);
      sheet.addRow(input.fields);
      for (const row of rows) sheet.addRow(input.fields.map((field) => safeCell(row[field])));
      sheet.getRow(4).font = { bold: true };
      const buffer = await workbook.xlsx.writeBuffer();
      response.setHeader('Content-Disposition', `attachment; filename="${input.category}-report.xlsx"`);
      response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      return response.send(Buffer.from(buffer));
    }
    response.setHeader('Content-Disposition', `attachment; filename="${input.category}-report.pdf"`);
    response.setHeader('Content-Type', 'application/pdf');
    const document = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    document.pipe(response);
    document.fontSize(18).text('AXIORA');
    document.fontSize(14).text(title);
    document.fontSize(9).text(`Date range: ${range}`);
    document.text(`Generated: ${new Date().toISOString()}`);
    document.moveDown();
    document.fontSize(8).text(input.fields.join(' | '));
    for (const row of rows.slice(0, 500)) document.text(input.fields.map((field) => String(row[field] ?? '')).join(' | '));
    document.end();
  }
}
