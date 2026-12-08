import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';

/**
 * Lightweight demo role guard separating /api/admin/* endpoints.
 * See ADR-004: Replace with verified JWT / SSO claims in production.
 */
@Injectable()
export class DemoRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const roleHeader = req.headers['x-demo-role'];
    const role = Array.isArray(roleHeader) ? roleHeader[0] : roleHeader;

    if (role?.toLowerCase() !== 'admin') {
      throw new ForbiddenException(
        'Admin role required. Switch to Admin View or pass header "x-demo-role: admin".',
      );
    }
    return true;
  }
}
