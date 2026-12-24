import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { KeycloakJwtStrategy } from './keycloak-jwt.strategy.js';
import { PermissionsGuard } from './permissions.guard.js';

@Module({
  controllers: [AuthController],
  providers: [KeycloakJwtStrategy, PermissionsGuard],
  exports: [KeycloakJwtStrategy, PermissionsGuard],
})
export class AuthModule {}
