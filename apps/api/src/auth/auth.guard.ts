import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from '@world-alert/shared';
import { DEFAULT_DEMO_USER_ID } from '../database/sqlite.service';
import { AuthService } from './auth.service';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  authToken?: string;
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers['authorization'];
  const header = Array.isArray(auth) ? auth[0] : auth;
  if (header && header.toLowerCase().startsWith('bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  const queryToken = req.query?.['token'];
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}

/**
 * Resolves Bearer session token into req.user.
 * When no token is supplied (e.g., Swagger quick try-out or legacy integration tests),
 * falls back to the seeded primary demo user unless strict auth is required.
 */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(req);

    if (token) {
      const user = this.authService.resolveSession(token);
      if (!user) {
        throw new UnauthorizedException('Session expired or invalid. Please sign in again.');
      }
      req.user = user;
      req.authToken = token;
      return true;
    }

    const fallback = this.authService.getUserById(DEFAULT_DEMO_USER_ID);
    if (fallback) {
      req.user = fallback;
    }
    return true;
  }
}

@Injectable()
export class StrictAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(req);
    const user = this.authService.resolveSession(token);
    if (!user || !token) {
      throw new UnauthorizedException('Authentication required.');
    }
    req.user = user;
    req.authToken = token;
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return (
      req.user ?? {
        id: DEFAULT_DEMO_USER_ID,
        email: 'alex@worldpulse.dev',
        name: 'Alex Rivera',
        title: 'Risk & Seismic Analyst',
        role: 'user',
        initials: 'AR',
      }
    );
  },
);
