import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { passportJwtSecret } from 'jwks-rsa';

export type AuthenticatedIdentity = {
  keycloakId: string;
  email?: string;
  name?: string;
  roles: string[];
};

@Injectable()
export class KeycloakJwtStrategy extends PassportStrategy(Strategy, 'keycloak-jwt') {
  constructor() {
    const issuer = process.env.KEYCLOAK_ISSUER;
    const jwksUri = process.env.KEYCLOAK_JWKS_URI;
    const audience = process.env.KEYCLOAK_AUDIENCE;
    if (!issuer || !jwksUri || !audience) {
      throw new Error('KEYCLOAK_ISSUER, KEYCLOAK_JWKS_URI and KEYCLOAK_AUDIENCE are required');
    }
    new Logger(KeycloakJwtStrategy.name).log(`JWT validation configured for issuer ${issuer}, JWKS ${jwksUri}, audience ${audience}`);
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKeyProvider: passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 10,
        jwksUri,
      }),
      issuer,
      audience,
      algorithms: ['RS256'],
    });
  }

  validate(payload: Record<string, unknown>): AuthenticatedIdentity {
    const realmAccess = payload.realm_access as { roles?: unknown } | undefined;
    const roles = Array.isArray(realmAccess?.roles)
      ? realmAccess.roles.filter((role): role is string => typeof role === 'string')
      : [];
    return {
      keycloakId: String(payload.sub),
      email: typeof payload.email === 'string' ? payload.email : undefined,
      name: typeof payload.name === 'string' ? payload.name : undefined,
      roles,
    };
  }
}
