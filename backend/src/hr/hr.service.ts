import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { HrOrganizationService } from './hr-organization.service.js';

@Injectable()
export class HrService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organization: HrOrganizationService,
  ) {}

  async overview() {
    const organizationId = await this.organization.getOrganizationId();
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    const [totalEmployees, activeEmployees, inactiveEmployees, onLeaveEmployees, activeDepartments, newJoiners,
      departmentRows, typeRows, recent] = await Promise.all([
      this.prisma.employee.count({ where: { organizationId } }),
      this.prisma.employee.count({ where: { organizationId, employmentStatus: 'ACTIVE' } }),
      this.prisma.employee.count({ where: { organizationId, employmentStatus: 'INACTIVE' } }),
      this.prisma.employee.count({ where: { organizationId, employmentStatus: 'ON_LEAVE' } }),
      this.prisma.department.count({ where: { organizationId, isActive: true } }),
      this.prisma.employee.count({ where: { organizationId, joiningDate: { gte: monthStart, lt: nextMonth } } }),
      this.prisma.employee.groupBy({ by: ['departmentId'], where: { organizationId }, _count: { _all: true } }),
      this.prisma.employee.groupBy({ by: ['employmentType'], where: { organizationId }, _count: { _all: true } }),
      this.prisma.employee.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true, employeeCode: true, firstName: true, lastName: true, designation: true,
          employmentStatus: true, joiningDate: true,
          department: { select: { id: true, name: true } },
        },
      }),
    ]);

    const departmentIds = departmentRows.map((row) => row.departmentId);
    const departments = departmentIds.length
      ? await this.prisma.department.findMany({ where: { id: { in: departmentIds }, organizationId }, select: { id: true, name: true } })
      : [];
    const departmentNames = new Map(departments.map((department) => [department.id, department.name]));

    return {
      statistics: {
        totalEmployees, activeEmployees, inactiveEmployees, onLeaveEmployees,
        activeDepartments, newEmployeesThisMonth: newJoiners,
      },
      departmentDistribution: departmentRows.map((row) => ({
        departmentId: row.departmentId,
        departmentName: departmentNames.get(row.departmentId) ?? 'Unknown',
        count: row._count._all,
      })),
      employmentTypeDistribution: typeRows.map((row) => ({
        employmentType: row.employmentType,
        count: row._count._all,
      })),
      recentEmployees: recent,
      unavailable: {
        attendanceStatistics: 'Module unavailable',
        pendingLeaveRequests: 'Module unavailable',
      },
    };
  }
}
