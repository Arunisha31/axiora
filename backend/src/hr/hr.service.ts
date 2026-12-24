import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class HrService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const organizationId = await this.resolveOrganizationId();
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

  private async resolveOrganizationId(): Promise<string> {
    const configuredOrganizationId = process.env.HR_ORGANIZATION_ID?.trim();
    if (configuredOrganizationId) {
      const organization = await this.prisma.organization.findUnique({
        where: { id: configuredOrganizationId },
        select: { id: true },
      });
      if (!organization) {
        throw new ServiceUnavailableException('HR_ORGANIZATION_ID does not match an existing organization.');
      }
      return organization.id;
    }

    const organizations = await this.prisma.organization.findMany({
      select: { id: true },
      take: 2,
    });
    if (organizations.length === 0) {
      throw new ServiceUnavailableException('No organization is available for HR data.');
    }
    if (organizations.length > 1) {
      throw new ServiceUnavailableException('Multiple organizations exist. Configure HR_ORGANIZATION_ID.');
    }
    return organizations[0].id;
  }
}
