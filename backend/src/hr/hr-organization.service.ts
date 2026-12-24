import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class HrOrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrganizationId(): Promise<string> {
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
