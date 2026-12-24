import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('keycloak-jwt') {
  private readonly logger = new Logger(JwtAuthGuard.name);

  handleRequest<TUser = unknown>(error: unknown, user: TUser | false, info: unknown): TUser {
    if (user) return user;

    const detail = this.describeFailure(error, info);
    this.logger.warn(`JWT authentication rejected: ${detail}`);
    throw error instanceof UnauthorizedException ? error : new UnauthorizedException(detail);
  }

  private describeFailure(error: unknown, info: unknown): string {
    const source = [error, info]
      .map((value) => {
        if (value instanceof Error) return `${value.name}: ${value.message}`;
        if (typeof value === 'string') return value;
        if (value && typeof value === 'object' && 'message' in value) return String((value as { message?: unknown }).message ?? '');
        return '';
      })
      .join(' ')
      .toLowerCase();

    if (!source || source.includes('unauthorized') && !source.includes('token')) return 'Missing or malformed access token';
    if (source.includes('expired') || source.includes('jwt expired')) return 'Expired access token';
    if (source.includes('issuer')) return 'Invalid issuer';
    if (source.includes('audience') || source.includes('aud')) return 'Invalid audience';
    if (source.includes('signature') || source.includes('kid') || source.includes('json web signature')) return 'Invalid signature or signing key';
    if (source.includes('jwks') || source.includes('econnrefused') || source.includes('enotfound') || source.includes('getaddrinfo')) return 'JWKS connection failure';
    if (source.includes('no auth token')) return 'Missing access token';
    return 'Invalid access token';
  }
}
