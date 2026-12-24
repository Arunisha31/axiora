import { Module } from '@nestjs/common';
import { HrController } from './hr.controller.js';
import { HrService } from './hr.service.js';
import { OrganizationsModule } from '../organizations/organizations.module.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({ imports: [OrganizationsModule, AuthModule], controllers: [HrController], providers: [HrService] })
export class HrModule {}
