import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthenticatedRequest, extractBearerToken } from '../../auth/auth.guard';
import { AuthService } from '../../auth/auth.service';

/**
 * Admin authorization guard protecting /api/admin/* endpoints.
 * Checks verified session token role first; falls back to x-demo-role: admin
 * only when no Bearer token is provided (preserving Swagger & CLI workflows).
 */
@Injectable()
export class DemoRoleGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(req);

    if (token) {
      const user = this.authService.resolveSession(token);
      if (!user) {
        throw new UnauthorizedException('Session expired or invalid.');
      }
      req.user = user;
      req.authToken = token;
      if (user.role !== 'admin') {
        throw new ForbiddenException('Admin role required. Sign in as Ops Admin to access this console.');
      }
      return true;
    }

    const roleHeader = req.headers['x-demo-role'];
    const role = Array.isArray(roleHeader) ? roleHeader[0] : roleHeader;

    if (role?.toLowerCase() !== 'admin') {
      throw new ForbiddenException(
        'Admin role required. Sign in as Ops Admin or pass header "x-demo-role: admin".',
      );
    }
    return true;
  }
}
