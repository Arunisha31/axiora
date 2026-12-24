import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Request } from 'express';
import { isApplicationRole, permissionsForRoles } from './rbac.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() request: Request & { user: { keycloakId: string; email?: string; name?: string; roles?: string[] } }) {
    const identity = request.user;
    const user = await this.prisma.user.upsert({
      where: { keycloakId: identity.keycloakId },
      create: {
        keycloakId: identity.keycloakId,
        email: identity.email ?? `${identity.keycloakId}@unknown.local`,
        name: identity.name,
      },
      update: { email: identity.email, name: identity.name },
      include: { memberships: { include: { organization: true } } },
    });
    const roles = (identity.roles ?? []).filter(isApplicationRole);
    return {
      id: user.id,
      keycloakId: user.keycloakId,
      email: user.email,
      name: user.name,
      roles,
      permissions: permissionsForRoles(roles),
      organizations: user.memberships.map((membership) => membership.organization),
    };
  }
}
