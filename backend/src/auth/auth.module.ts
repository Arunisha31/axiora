import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { KeycloakJwtStrategy } from './keycloak-jwt.strategy.js';

@Module({
  controllers: [AuthController],
  providers: [KeycloakJwtStrategy],
  exports: [KeycloakJwtStrategy],
})
export class AuthModule {}
