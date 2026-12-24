import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { HrModule } from './hr/hr.module.js';

@Module({
  imports: [PassportModule, PrismaModule, AuthModule, OrganizationsModule, HrModule],
  controllers: [AppController],
})
export class AppModule {}
