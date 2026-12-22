import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const organizationId = request.headers['x-organization-id'];
    if (!organizationId || typeof organizationId !== 'string') {
      throw new ForbiddenException('An active organization is required');
    }
    const identity = request.user as { keycloakId: string } | undefined;
    if (!identity?.keycloakId) return false;
    const membership = await this.prisma.membership.findFirst({
      where: {
        organizationId,
        user: { keycloakId: identity.keycloakId },
      },
    });
    if (!membership) throw new ForbiddenException('Organization access denied');
    request.organizationId = organizationId;
    return true;
  }
}
