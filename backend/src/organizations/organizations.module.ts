import { Module } from '@nestjs/common';
import { OrganizationsController } from './organizations.controller.js';
import { OrganizationGuard } from './organization.guard.js';

@Module({
  controllers: [OrganizationsController],
  providers: [OrganizationGuard],
  exports: [OrganizationGuard],
})
export class OrganizationsModule {}
