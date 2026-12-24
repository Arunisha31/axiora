import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { OrganizationGuard } from '../organizations/organization.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import { HrService } from './hr.service.js';

@Controller('hr')
export class HrController {
  constructor(private readonly hr: HrService) {}

  @Get('overview')
  @UseGuards(JwtAuthGuard, OrganizationGuard, PermissionsGuard)
  @Permissions('employees.manage')
  overview(@Req() request: { organizationId: string }) {
    return this.hr.overview(request.organizationId);
  }
}
