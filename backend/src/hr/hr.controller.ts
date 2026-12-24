import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { PermissionsGuard } from '../auth/permissions.guard.js';
import { Permissions } from '../auth/permissions.decorator.js';
import { HrService } from './hr.service.js';

@Controller('hr')
export class HrController {
  constructor(private readonly hr: HrService) {}

  @Get('overview')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('employees.manage')
  overview() {
    return this.hr.overview();
  }
}
