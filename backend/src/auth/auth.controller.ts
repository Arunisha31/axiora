import { Controller, Get, Logger, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Request } from 'express';
import { isApplicationRole, permissionsForRoles } from './rbac.js';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() request: Request & { user: { keycloakId: string; email?: string; name?: string; roles?: string[] } }) {
    const identity = request.user;
    const roles = (identity.roles ?? []).filter(isApplicationRole);
    let user: { id: string; keycloakId: string; email: string; name: string | null } | null = null;
    let organizations: Array<{ id: string; name: string }> = [];
    let organizationMembershipsAvailable = false;
    try {
      const synchronizedUser = await this.prisma.user.upsert({
        where: { keycloakId: identity.keycloakId },
        create: {
          keycloakId: identity.keycloakId,
          email: identity.email ?? `${identity.keycloakId}@unknown.local`,
          name: identity.name,
        },
        update: { email: identity.email, name: identity.name },
        include: { memberships: { include: { organization: true } } },
      });
      user = synchronizedUser;
      organizations = synchronizedUser.memberships.map((membership) => membership.organization);
      organizationMembershipsAvailable = true;
    } catch (error) {
      // Dashboard shell authorization is Keycloak/JWT based and must not depend on Prisma availability or memberships.
      this.logger.warn(`Optional Prisma identity/membership synchronization failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    }
    return {
      id: user?.id ?? identity.keycloakId,
      keycloakId: identity.keycloakId,
      email: user?.email ?? identity.email ?? `${identity.keycloakId}@unknown.local`,
      name: user?.name ?? identity.name ?? null,
      roles,
      permissions: permissionsForRoles(roles),
      organizations,
      organizationMembershipsAvailable,
    };
  }
}
