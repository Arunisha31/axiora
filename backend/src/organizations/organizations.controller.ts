import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OrganizationGuard } from './organization.guard.js';

@Controller('organizations')
export class OrganizationsController {
  @Get('current')
  @UseGuards(JwtAuthGuard, OrganizationGuard)
  current(@Req() request: { organizationId: string }) {
    return { organizationId: request.organizationId };
  }
}
