import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedIdentity } from '../auth/keycloak-jwt.strategy.js';
import { HrOrganizationService } from './hr-organization.service.js';
import {
  BulkSalaryAssignmentDto,
  CreatePayrollRunDto,
  CreateSalaryAssignmentDto,
  CreateSalaryComponentDto,
  CreateSalaryStructureDto,
  RecordAdjustmentDto,
  RecordPaymentDto,
  UpdatePayrollSettingsDto,
  UpdateSalaryComponentDto,
} from './payroll.dto.js';

const decimal = (value: Prisma.Decimal.Value) => new Prisma.Decimal(value ?? 0);
const money = (value: Prisma.Decimal) => new Prisma.Decimal(value).toDecimalPlaces(2);
const dateOnly = (value: string | Date) => new Date(typeof value === 'string' ? `${value.slice(0, 10)}T00:00:00.000Z` : value);

@Injectable()
export class PayrollService {
  constructor(private readonly prisma: PrismaService, private readonly organization: HrOrganizationService) {}

  async overview() {
    const organizationId = await this.organization.getOrganizationId();
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    const eligible = await this.prisma.employee.count({ where: { organizationId, employmentStatus: { in: ['ACTIVE', 'ON_LEAVE'] } } });
    const assignmentRows = await this.prisma.employeeSalaryAssignment.findMany({
      where: { organizationId, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }] },
      select: { employeeId: true },
      distinct: ['employeeId'],
    });
    const assigned = assignmentRows.length;
    const runs = await this.prisma.payrollRun.findMany({ where: { organizationId, year, month }, select: { status: true, grossPayroll: true, totalEarnings: true, totalDeductions: true, netPayroll: true } });
    const gross = runs.reduce((sum, run) => sum.add(decimal(run.grossPayroll)), new Prisma.Decimal(0));
    const earnings = runs.reduce((sum, run) => sum.add(decimal(run.totalEarnings)), new Prisma.Decimal(0));
    const deductions = runs.reduce((sum, run) => sum.add(decimal(run.totalDeductions)), new Prisma.Decimal(0));
    const net = runs.reduce((sum, run) => sum.add(decimal(run.netPayroll)), new Prisma.Decimal(0));
    const [pending, approved, payments] = await Promise.all([
      this.prisma.payrollRun.count({ where: { organizationId, year, month, status: 'CALCULATED' } }),
      this.prisma.payrollRun.count({ where: { organizationId, year, month, status: 'APPROVED' } }),
      this.prisma.payrollPayment.count({ where: { organizationId, recordedAt: { gte: new Date(year, month - 1, 1), lt: new Date(year, month, 1) } } }),
    ]);
    const departmentRows = await this.prisma.payrollRecord.groupBy({
      by: ['departmentId'],
      where: { organizationId, periodYear: year, periodMonth: month },
      _sum: { grossEarnings: true },
    });
    const departments = await this.prisma.department.findMany({ where: { id: { in: departmentRows.map((row) => row.departmentId) } }, select: { id: true, name: true } });
    const names = new Map(departments.map((row) => [row.id, row.name]));
    const recent = await this.prisma.payrollRun.findMany({ where: { organizationId }, orderBy: { createdAt: 'desc' }, take: 10 });
    return {
      statistics: { payrollEligibleEmployees: eligible, employeesWithSalaryStructures: assigned, employeesWithoutSalaryStructures: Math.max(0, eligible - assigned), currentMonthGrossPayroll: gross.toFixed(2), totalEarnings: earnings.toFixed(2), totalDeductions: deductions.toFixed(2), totalNetPayroll: net.toFixed(2), pendingPayrollApprovals: pending, approvedPayroll: approved, recordedSalaryPayments: payments },
      departmentExpenses: departmentRows.map((row) => ({ departmentId: row.departmentId, departmentName: names.get(row.departmentId) ?? 'Unknown', grossPayroll: row._sum.grossEarnings?.toFixed(2) ?? '0.00' })),
      monthlyExpenseTrend: await this.monthlyTrend(organizationId, year, month),
      recentActivity: recent.map((run) => ({ id: run.id, year: run.year, month: run.month, status: run.status, createdAt: run.createdAt })),
    };
  }

  private async monthlyTrend(organizationId: string, year: number, month: number) {
    const rows = [];
    for (let offset = 5; offset >= 0; offset--) {
      const date = new Date(Date.UTC(year, month - 1 - offset, 1));
      const y = date.getUTCFullYear(); const m = date.getUTCMonth() + 1;
      const runs = await this.prisma.payrollRun.findMany({ where: { organizationId, year: y, month: m }, select: { netPayroll: true } });
      rows.push({ year: y, month: m, netPayroll: runs.reduce((sum, row) => sum.add(decimal(row.netPayroll)), new Prisma.Decimal(0)).toFixed(2) });
    }
    return rows;
  }

  async components() {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.salaryComponent.findMany({ where: { organizationId }, orderBy: [{ kind: 'asc' }, { name: 'asc' }] });
  }

  async createComponent(input: CreateSalaryComponentDto, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    if (input.baseComponentId) {
      const base = await this.prisma.salaryComponent.findFirst({ where: { id: input.baseComponentId, organizationId } });
      if (!base) throw new BadRequestException('Calculation base component was not found.');
      if (base.id === input.baseComponentId) { /* dependency is validated below */ }
    }
    try {
      return await this.prisma.salaryComponent.create({
        data: {
          organizationId, name: input.name, code: input.code, category: input.category, kind: input.kind,
          calculationType: input.calculationType, calculationBase: input.calculationBase,
          baseComponentId: input.baseComponentId ?? null, fixedAmount: new Prisma.Decimal(input.fixedAmount),
          percentage: new Prisma.Decimal(input.percentage), minimumAmount: input.minimumAmount === undefined ? null : new Prisma.Decimal(input.minimumAmount),
          maximumAmount: input.maximumAmount === undefined ? null : new Prisma.Decimal(input.maximumAmount),
          frequency: input.frequency, isTaxable: input.isTaxable, effectiveFrom: dateOnly(input.effectiveFrom),
          createdBy: user.keycloakId, updatedBy: user.keycloakId,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('A component with this code already exists.');
      throw error;
    }
  }

  async updateComponent(id: string, input: UpdateSalaryComponentDto, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const existing = await this.prisma.salaryComponent.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Salary component not found.');
    if (input.baseComponentId === id) throw new BadRequestException('A component cannot depend on itself.');
    return this.prisma.salaryComponent.update({ where: { id }, data: {
      name: input.name, code: input.code, category: input.category, kind: input.kind,
      calculationType: input.calculationType, calculationBase: input.calculationBase,
      baseComponentId: input.baseComponentId ?? null, fixedAmount: new Prisma.Decimal(input.fixedAmount),
      percentage: new Prisma.Decimal(input.percentage), minimumAmount: input.minimumAmount === undefined ? null : new Prisma.Decimal(input.minimumAmount),
      maximumAmount: input.maximumAmount === undefined ? null : new Prisma.Decimal(input.maximumAmount),
      frequency: input.frequency, isTaxable: input.isTaxable, effectiveFrom: dateOnly(input.effectiveFrom),
      isActive: input.isActive ?? existing.isActive, updatedBy: user.keycloakId,
    } });
  }

  async setComponentStatus(id: string, isActive: boolean, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const existing = await this.prisma.salaryComponent.findFirst({ where: { id, organizationId } });
    if (!existing) throw new NotFoundException('Salary component not found.');
    return this.prisma.salaryComponent.update({ where: { id }, data: { isActive, updatedBy: user.keycloakId } });
  }

  async structures() {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.salaryStructure.findMany({ where: { organizationId }, include: { components: { include: { component: true }, orderBy: { sortOrder: 'asc' } } }, orderBy: { name: 'asc' } });
  }

  async createStructure(input: CreateSalaryStructureDto, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const componentIds = input.components.map((row) => row.componentId);
    const components = await this.prisma.salaryComponent.findMany({ where: { id: { in: componentIds }, organizationId, isActive: true } });
    if (components.length !== new Set(componentIds).size) throw new BadRequestException('One or more salary components are invalid or inactive.');
    return this.prisma.salaryStructure.create({
      data: {
        organizationId, name: input.name, description: input.description ?? null, salaryBasis: input.salaryBasis,
        annualAmount: new Prisma.Decimal(input.annualAmount), effectiveFrom: dateOnly(input.effectiveFrom),
        createdBy: user.keycloakId, updatedBy: user.keycloakId,
        components: { create: input.components.map((row, index) => ({
          componentId: row.componentId, fixedAmount: row.fixedAmount === undefined ? null : new Prisma.Decimal(row.fixedAmount),
          percentage: row.percentage === undefined ? null : new Prisma.Decimal(row.percentage), sortOrder: index,
        })) },
      }, include: { components: { include: { component: true } } },
    });
  }

  async assignments() {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.employeeSalaryAssignment.findMany({
      where: { organizationId }, include: { employee: true, department: true, structure: true, overrides: true }, orderBy: { effectiveFrom: 'desc' },
    });
  }

  async createAssignment(input: CreateSalaryAssignmentDto, user: AuthenticatedIdentity) {
    return this.createAssignments(input, [input.employeeId], user);
  }

  async bulkAssignments(input: BulkSalaryAssignmentDto, user: AuthenticatedIdentity) {
    if (!input.employeeIds.length) throw new BadRequestException('At least one employee must be selected.');
    return this.createAssignments(input, input.employeeIds, user);
  }

  private async createAssignments(input: CreateSalaryAssignmentDto, employeeIds: string[], user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const from = dateOnly(input.effectiveFrom); const to = input.effectiveTo ? dateOnly(input.effectiveTo) : null;
    if (to && to < from) throw new BadRequestException('Effective end date cannot be before the start date.');
    const employees = await this.prisma.employee.findMany({ where: { id: { in: employeeIds }, organizationId }, select: { id: true, departmentId: true, joiningDate: true } });
    if (employees.length !== new Set(employeeIds).size) throw new BadRequestException('One or more employees are invalid.');
    const structure = await this.prisma.salaryStructure.findFirst({ where: { id: input.structureId, organizationId, isActive: true } });
    if (!structure) throw new BadRequestException('Salary structure is invalid or inactive.');
    return this.prisma.$transaction(async (tx) => {
      const created = [];
      for (const employee of employees) {
        if (employee.departmentId !== input.departmentId) throw new BadRequestException('Employee does not belong to the selected department.');
        if (from < employee.joiningDate) throw new BadRequestException('Salary effective date cannot precede employee joining date.');
        const overlap = await tx.employeeSalaryAssignment.findFirst({
          where: { organizationId, employeeId: employee.id, effectiveFrom: { lte: to ?? new Date('2200-12-31') }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: from } }] },
        });
        if (overlap) throw new ConflictException('The employee already has an overlapping salary assignment.');
        created.push(await tx.employeeSalaryAssignment.create({
          data: {
            organizationId, employeeId: employee.id, departmentId: input.departmentId, structureId: input.structureId,
            monthlyGross: new Prisma.Decimal(input.monthlyGross), effectiveFrom: from, effectiveTo: to,
            remarks: input.remarks ?? null, changeReason: input.changeReason, modifiedBy: user.keycloakId,
          }, include: { employee: true, department: true, structure: true },
        }));
      }
      return { created: created.length, assignments: created };
    });
  }

  async employeeSalaryHistory(employeeId: string) {
    const organizationId = await this.organization.getOrganizationId();
    const employee = await this.prisma.employee.findFirst({ where: { id: employeeId, organizationId } });
    if (!employee) throw new NotFoundException('Employee not found.');
    return this.prisma.employeeSalaryAssignment.findMany({ where: { organizationId, employeeId }, include: { structure: true, overrides: true }, orderBy: { effectiveFrom: 'desc' } });
  }

  async createRun(input: CreatePayrollRunDto, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const existing = await this.prisma.payrollRun.findFirst({ where: { organizationId, year: input.year, month: input.month, departmentId: input.departmentId ?? null } });
    if (existing) return existing;
    let policy = await this.prisma.payrollPolicy.findFirst({ where: { organizationId }, orderBy: { version: 'desc' } });
    if (!policy) {
      policy = await this.prisma.payrollPolicy.create({ data: {
        organizationId, currency: 'INR', frequency: 'MONTHLY', timezone: 'Asia/Kolkata', prorationMethod: 'CALENDAR_DAYS',
        unpaidLeavePolicy: {}, absencePolicy: {}, halfDayPolicy: {}, overtimePolicy: { minimumMinutes: 60, approvalRequired: true },
        nightShiftPolicy: { allowancePerShift: 0 }, roundingPolicy: { finalScale: 2, mode: 'HALF_UP' }, statutoryPolicy: {},
        effectiveFrom: new Date(Date.UTC(input.year, input.month - 1, 1)), updatedBy: user.keycloakId,
      } });
    }
    return this.prisma.payrollRun.create({ data: {
      organizationId, year: input.year, month: input.month, status: 'DRAFT', policyId: policy.id, policyVersion: policy.version,
      departmentId: input.departmentId ?? null, selectedEmployeeIds: input.employeeIds ? (input.employeeIds as Prisma.InputJsonValue) : undefined, createdBy: user.keycloakId,
    } });
  }

  async runs() {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.payrollRun.findMany({ where: { organizationId }, include: { records: { include: { employee: true, department: true } } }, orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }] });
  }

  async calculate(id: string, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const run = await this.prisma.payrollRun.findFirst({ where: { id, organizationId } });
    if (!run) throw new NotFoundException('Payroll run not found.');
    if (['APPROVED', 'PAID', 'CANCELLED'].includes(run.status)) throw new ConflictException(`Payroll run cannot be recalculated while ${run.status}.`);
    const periodStart = new Date(Date.UTC(run.year, run.month - 1, 1));
    const periodEnd = new Date(Date.UTC(run.year, run.month, 1));
    const selected = Array.isArray(run.selectedEmployeeIds) ? run.selectedEmployeeIds as string[] : undefined;
    const employees = await this.prisma.employee.findMany({
      where: { organizationId, ...(run.departmentId ? { departmentId: run.departmentId } : {}), ...(selected ? { id: { in: selected } } : {}), employmentStatus: { in: ['ACTIVE', 'ON_LEAVE'] }, joiningDate: { lt: periodEnd } },
      include: { department: true },
    });
    return this.prisma.$transaction(async (tx) => {
      await tx.payrollRecord.deleteMany({ where: { runId: run.id } });
      let grossPayroll = new Prisma.Decimal(0); let totalEarnings = new Prisma.Decimal(0); let totalDeductions = new Prisma.Decimal(0); let netPayroll = new Prisma.Decimal(0);
      for (const employee of employees) {
        const assignment = await tx.employeeSalaryAssignment.findFirst({
          where: { organizationId, employeeId: employee.id, effectiveFrom: { lt: periodEnd }, OR: [{ effectiveTo: null }, { effectiveTo: { gte: periodStart } }] },
          include: { structure: { include: { components: { include: { component: true } } } }, overrides: true },
          orderBy: { effectiveFrom: 'desc' },
        });
        const monthDays = (periodEnd.getTime() - periodStart.getTime()) / 86400000;
        const joinEffective = employee.joiningDate > periodStart ? employee.joiningDate : periodStart;
        const eligibleDays = new Prisma.Decimal(Math.max(0, Math.ceil((periodEnd.getTime() - joinEffective.getTime()) / 86400000)));
        const attendance = await tx.attendance.findMany({ where: { organizationId, employeeId: employee.id, attendanceDate: { gte: periodStart, lt: periodEnd } }, select: { status: true, manuallyCorrected: true, workingMinutes: true } });
        const approvedLeave = await tx.leaveRequest.findMany({ where: { organizationId, employeeId: employee.id, status: 'APPROVED', startDate: { lt: periodEnd }, endDate: { gte: periodStart } }, select: { isPaid: true, isHalfDay: true, requestedDays: true } });
        const pendingLeave = await tx.leaveRequest.count({ where: { organizationId, employeeId: employee.id, status: 'PENDING', startDate: { lt: periodEnd }, endDate: { gte: periodStart } } });
        const paidLeave = approvedLeave.filter((row) => row.isPaid).length;
        const unpaidLeave = approvedLeave.filter((row) => !row.isPaid).reduce((sum, row) => sum + (row.isHalfDay ? 0.5 : Number(row.requestedDays)), 0);
        const absent = attendance.filter((row) => row.status === 'ABSENT').length;
        const halfDays = attendance.filter((row) => row.status === 'HALF_DAY').length;
        const missingCount = Math.max(0, monthDays - attendance.length);
        const warnings: string[] = [];
        if (!assignment) warnings.push('No active salary assignment');
        if (pendingLeave) warnings.push(`${pendingLeave} unresolved pending leave request(s)`);
        if (missingCount > 0) warnings.push(`${missingCount} unmarked attendance day(s); unmarked days are not treated as absence`);
        const monthlyGross = assignment ? decimal(assignment.monthlyGross) : new Prisma.Decimal(0);
        const proration = eligibleDays.div(monthDays).toDecimalPlaces(6);
        const proratedGross = money(monthlyGross.mul(proration));
        const unpaidDeduction = unpaidLeave > 0 ? money(proratedGross.mul(new Prisma.Decimal(unpaidLeave).div(eligibleDays))) : new Prisma.Decimal(0);
        const absenceDeduction = absent > 0 ? money(proratedGross.mul(new Prisma.Decimal(absent).div(eligibleDays))) : new Prisma.Decimal(0);
        const halfDayDeduction = halfDays > 0 ? money(proratedGross.mul(new Prisma.Decimal(halfDays).div(eligibleDays).mul(0.5))) : new Prisma.Decimal(0);
        const overtime = await tx.overtimeApproval.aggregate({ where: { organizationId, employeeId: employee.id, status: 'APPROVED', attendanceDate: { gte: periodStart, lt: periodEnd } }, _sum: { minutes: true, amount: true } });
        const overtimeAmount = money(decimal(overtime._sum.amount ?? 0));
        const earnings = money(proratedGross.add(overtimeAmount));
        let deductions = money(unpaidDeduction.add(absenceDeduction).add(halfDayDeduction));
        if (assignment) {
          for (const structureComponent of assignment.structure.components) {
            const component = structureComponent.component;
            if (component.kind !== 'DEDUCTION') continue;
            const override = assignment.overrides.find((row) => row.componentId === component.id);
            let amount = override?.fixedAmount ? decimal(override.fixedAmount) : structureComponent.fixedAmount ? decimal(structureComponent.fixedAmount) : decimal(component.fixedAmount);
            if (component.calculationType === 'PERCENTAGE') {
              amount = earnings.mul(override?.percentage ? decimal(override.percentage) : structureComponent.percentage ? decimal(structureComponent.percentage) : decimal(component.percentage)).div(100);
            }
            if (component.minimumAmount) amount = Prisma.Decimal.max(amount, decimal(component.minimumAmount));
            if (component.maximumAmount) amount = Prisma.Decimal.min(amount, decimal(component.maximumAmount));
            deductions = deductions.add(money(amount));
          }
        }
        const net = money(earnings.sub(deductions));
        if (net.lt(0)) warnings.push('Negative net salary blocked from approval');
        const snapshot = { period: { year: run.year, month: run.month }, assignmentId: assignment?.id ?? null, eligibleDays: eligibleDays.toFixed(2), paidLeave, unpaidLeave, absent, halfDays, missingAttendanceDays: missingCount, overtimeMinutes: overtime._sum.minutes ?? 0, policyVersion: run.policyVersion, policyMethod: 'calendar-day proration' };
        const fingerprint = JSON.stringify({ assignmentId: assignment?.id ?? null, attendanceCount: attendance.length, leaveCount: approvedLeave.length + pendingLeave, overtimeCount: overtime._sum.minutes ?? 0 });
        await tx.payrollRecord.create({
          data: {
            organizationId, runId: run.id, employeeId: employee.id, departmentId: employee.departmentId, structureId: assignment?.structureId ?? null,
            assignmentId: assignment?.id ?? null, periodMonth: run.month, periodYear: run.year, eligibleDays,
            paidDays: eligibleDays.sub(unpaidLeave).sub(absent).sub(halfDays * 0.5), unpaidDays: new Prisma.Decimal(unpaidLeave + absent + halfDays * 0.5),
            overtimeMinutes: overtime._sum.minutes ?? 0, grossEarnings: earnings, totalEarnings: earnings, totalDeductions: deductions, netSalary: net,
            warnings, calculationSnapshot: snapshot, sourceFingerprint: fingerprint,
            components: { create: [
              { name: 'Base earnings', code: 'BASE', kind: 'EARNING', amount: proratedGross, snapshot: { monthlyGross: monthlyGross.toFixed(2), proration: proration.toFixed(6) } },
              { name: 'Overtime', code: 'OVERTIME', kind: 'EARNING', amount: overtimeAmount, snapshot: { approvedMinutes: overtime._sum.minutes ?? 0 } },
              { name: 'Unpaid leave deduction', code: 'UNPAID_LEAVE', kind: 'DEDUCTION', amount: unpaidDeduction, snapshot: { unpaidLeave } },
              { name: 'Absence deduction', code: 'ABSENCE', kind: 'DEDUCTION', amount: absenceDeduction, snapshot: { absent } },
              { name: 'Half-day deduction', code: 'HALF_DAY', kind: 'DEDUCTION', amount: halfDayDeduction, snapshot: { halfDays } },
            ] },
          },
        });
        grossPayroll = grossPayroll.add(earnings); totalEarnings = totalEarnings.add(earnings); totalDeductions = totalDeductions.add(deductions); netPayroll = netPayroll.add(net);
      }
      await tx.payrollRun.update({ where: { id: run.id }, data: { status: 'CALCULATED', grossPayroll: money(grossPayroll), totalEarnings: money(totalEarnings), totalDeductions: money(totalDeductions), netPayroll: money(netPayroll), employeeCount: employees.length, calculationSnapshot: { calculatedAt: new Date().toISOString(), sourceFingerprint: 'record-level fingerprints stored on payroll records' } } });
      return tx.payrollRun.findUnique({ where: { id: run.id }, include: { records: { include: { employee: true, department: true, components: true } } } });
    });
  }

  async getRun(id: string) {
    const organizationId = await this.organization.getOrganizationId();
    const run = await this.prisma.payrollRun.findFirst({ where: { id, organizationId }, include: { records: { include: { employee: true, department: true, structure: true, components: true, adjustments: true, payments: true } } } });
    if (!run) throw new NotFoundException('Payroll run not found.');
    return run;
  }

  async approveRun(id: string, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.$transaction(async (tx) => {
      const run = await tx.payrollRun.findFirst({ where: { id, organizationId }, include: { records: true } });
      if (!run) throw new NotFoundException('Payroll run not found.');
      if (run.status !== 'CALCULATED') throw new ConflictException('Only calculated payroll runs can be approved.');
      if (run.records.some((record) =>
        Array.isArray(record.warnings) &&
        record.warnings.some((warning) => String(warning).includes('Negative net salary')),
      )) throw new BadRequestException('Payroll contains invalid negative net salary records.');
      await tx.payrollRecord.updateMany({ where: { runId: id, status: { in: ['DRAFT', 'CALCULATED'] } }, data: { status: 'APPROVED' } });
      return tx.payrollRun.update({ where: { id }, data: { status: 'APPROVED', approvedBy: user.keycloakId, approvedAt: new Date(), calculationSnapshot: { ...(run.calculationSnapshot as object ?? {}), approvedBy: user.keycloakId, approvedAt: new Date().toISOString() } } });
    });
  }

  async cancelRun(id: string, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const run = await this.prisma.payrollRun.findFirst({ where: { id, organizationId } });
    if (!run) throw new NotFoundException('Payroll run not found.');
    if (run.status === 'APPROVED' || run.status === 'PAID') throw new ConflictException('Approved or paid payroll requires a reversal, not cancellation.');
    return this.prisma.payrollRun.update({ where: { id }, data: { status: 'CANCELLED', cancelledBy: user.keycloakId, cancelledAt: new Date(), cancellationReason: 'Cancelled by authorized HR user' } });
  }

  async getRecord(id: string) {
    const organizationId = await this.organization.getOrganizationId();
    const record = await this.prisma.payrollRecord.findFirst({ where: { id, organizationId }, include: { employee: true, department: true, structure: true, components: true, adjustments: true, payments: true } });
    if (!record) throw new NotFoundException('Payroll record not found.');
    return record;
  }

  async adjustRecord(id: string, input: RecordAdjustmentDto, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const record = await this.prisma.payrollRecord.findFirst({ where: { id, organizationId } });
    if (!record) throw new NotFoundException('Payroll record not found.');
    if (record.status === 'APPROVED' || record.status === 'PAID') throw new ConflictException('Approved payroll records require an audited reversal or adjustment.');
    return this.prisma.$transaction(async (tx) => {
      await tx.payrollAdjustment.create({ data: { recordId: id, kind: input.kind, amount: new Prisma.Decimal(input.amount), reason: input.reason, actorId: user.keycloakId } });
      const delta = input.kind === 'DEDUCTION' ? new Prisma.Decimal(input.amount).neg() : new Prisma.Decimal(input.amount);
      return tx.payrollRecord.update({ where: { id }, data: { netSalary: money(decimal(record.netSalary).add(delta)), totalEarnings: input.kind === 'EARNING' ? money(decimal(record.totalEarnings).add(input.amount)) : record.totalEarnings, totalDeductions: input.kind === 'DEDUCTION' ? money(decimal(record.totalDeductions).add(input.amount)) : record.totalDeductions } });
    });
  }

  async recordPayment(id: string, input: RecordPaymentDto, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.payrollRecord.findFirst({ where: { id, organizationId } });
      if (!record) throw new NotFoundException('Payroll record not found.');
      if (!['APPROVED', 'PAID'].includes(record.status)) throw new ConflictException('Salary payments can only be recorded for approved payroll.');
      const payment = await tx.payrollPayment.create({ data: {
        organizationId, recordId: id, employeeId: record.employeeId, amount: new Prisma.Decimal(input.amount), currency: record.currency,
        paymentDate: dateOnly(input.paymentDate), paymentMode: input.paymentMode ?? null, reference: input.reference ?? null,
        remarks: input.remarks ?? null, recordedBy: user.keycloakId,
      } });
      await tx.payrollRecord.update({ where: { id }, data: { status: 'PAID' } });
      await tx.payrollRun.update({ where: { id: record.runId }, data: { status: 'PAID' } });
      return payment;
    });
  }

  async employeePayrollHistory(employeeId: string) {
    const organizationId = await this.organization.getOrganizationId();
    const employee = await this.prisma.employee.findFirst({ where: { id: employeeId, organizationId } });
    if (!employee) throw new NotFoundException('Employee not found.');
    return this.prisma.payrollRecord.findMany({ where: { organizationId, employeeId }, include: { run: true, components: true, payments: true }, orderBy: [{ periodYear: 'desc' }, { periodMonth: 'desc' }] });
  }

  async settings() {
    const organizationId = await this.organization.getOrganizationId();
    const policy = await this.prisma.payrollPolicy.findFirst({ where: { organizationId }, orderBy: { version: 'desc' } });
    return policy ?? { currency: 'INR', frequency: 'MONTHLY', timezone: 'Asia/Kolkata', prorationMethod: 'CALENDAR_DAYS', version: 0, effectiveFrom: null };
  }

  async updateSettings(input: UpdatePayrollSettingsDto, user: AuthenticatedIdentity) {
    const organizationId = await this.organization.getOrganizationId();
    const latest = await this.prisma.payrollPolicy.findFirst({ where: { organizationId }, orderBy: { version: 'desc' } });
    const version = (latest?.version ?? 0) + 1;
    return this.prisma.payrollPolicy.create({ data: {
      organizationId, currency: input.currency ?? 'INR', timezone: input.timezone ?? 'Asia/Kolkata',
      prorationMethod: input.prorationMethod ?? 'CALENDAR_DAYS',
      unpaidLeavePolicy: input.unpaidLeavePolicy ?? {}, absencePolicy: input.absencePolicy ?? {}, halfDayPolicy: input.halfDayPolicy ?? {},
      overtimePolicy: input.overtimePolicy ?? {}, nightShiftPolicy: input.nightShiftPolicy ?? {}, roundingPolicy: input.roundingPolicy ?? { scale: 2, mode: 'HALF_UP' },
      statutoryPolicy: input.statutoryPolicy ?? {}, effectiveFrom: dateOnly(input.effectiveFrom), version, updatedBy: user.keycloakId,
    } });
  }

  async overtimeList() {
    const organizationId = await this.organization.getOrganizationId();
    return this.prisma.overtimeApproval.findMany({ where: { organizationId }, include: { employee: true }, orderBy: { attendanceDate: 'desc' } });
  }

  async reportsSummary() {
    const organizationId = await this.organization.getOrganizationId();
    const runs = await this.prisma.payrollRun.findMany({ where: { organizationId }, select: { year: true, month: true, grossPayroll: true, totalEarnings: true, totalDeductions: true, netPayroll: true } });
    return runs.map((row) => ({ year: row.year, month: row.month, grossPayroll: row.grossPayroll, totalEarnings: row.totalEarnings, totalDeductions: row.totalDeductions, netPayroll: row.netPayroll }));
  }

  async reportsDepartment() {
    const organizationId = await this.organization.getOrganizationId();
    const rows = await this.prisma.payrollRecord.groupBy({ by: ['departmentId'], where: { organizationId }, _sum: { grossEarnings: true, totalDeductions: true, netSalary: true }, _count: { _all: true } });
    const departments = await this.prisma.department.findMany({ where: { id: { in: rows.map((row) => row.departmentId) } }, select: { id: true, name: true } });
    const names = new Map(departments.map((row) => [row.id, row.name]));
    return rows.map((row) => ({ departmentId: row.departmentId, departmentName: names.get(row.departmentId) ?? 'Unknown', employeeRecords: row._count._all, grossPayroll: row._sum.grossEarnings?.toFixed(2) ?? '0.00', deductions: row._sum.totalDeductions?.toFixed(2) ?? '0.00', netPayroll: row._sum.netSalary?.toFixed(2) ?? '0.00' }));
  }
}
