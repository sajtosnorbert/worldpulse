import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { AuthResponse, AuthUser, DemoAccountHint, ThemePreference } from '@world-alert/shared';
import { DEMO_ACCOUNTS, SqliteService } from '../database/sqlite.service';

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  title: string;
  role: 'user' | 'admin';
  initials: string;
  theme?: string | null;
  created_at: string;
}

@Injectable()
export class AuthService {
  constructor(private readonly sqlite: SqliteService) {}

  listDemoAccounts(): DemoAccountHint[] {
    return DEMO_ACCOUNTS.map((acc) => ({ ...acc }));
  }

  login(email: string, password: string): AuthResponse {
    const normalizedEmail = (email ?? '').trim().toLowerCase();
    const row = this.sqlite.connection
      .prepare('SELECT * FROM users WHERE lower(email) = ?')
      .get(normalizedEmail) as unknown as UserRow | undefined;

    if (!row || !this.verifyPassword(password ?? '', row.password_hash)) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const token = randomBytes(24).toString('hex');
    const now = new Date().toISOString();
    this.sqlite.connection
      .prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)')
      .run(token, row.id, now);

    return {
      token,
      user: this.mapUser(row),
    };
  }

  logout(token: string): { loggedOut: boolean } {
    if (token) {
      this.sqlite.connection.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    }
    return { loggedOut: true };
  }

  resolveSession(token: string | null | undefined): AuthUser | null {
    if (!token) return null;
    const row = this.sqlite.connection
      .prepare(
        `SELECT u.* FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token = ?`,
      )
      .get(token) as unknown as UserRow | undefined;

    return row ? this.mapUser(row) : null;
  }

  getUserById(userId: string): AuthUser | null {
    const row = this.sqlite.connection
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(userId) as unknown as UserRow | undefined;

    return row ? this.mapUser(row) : null;
  }

  updateTheme(userId: string, theme: ThemePreference): AuthUser {
    if (theme !== 'dark' && theme !== 'light') {
      throw new BadRequestException('Theme must be either "dark" or "light".');
    }
    this.sqlite.connection
      .prepare('UPDATE users SET theme = ? WHERE id = ?')
      .run(theme, userId);

    const updated = this.getUserById(userId);
    if (!updated) {
      throw new UnauthorizedException('User account not found.');
    }
    return updated;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const [salt, hex] = storedHash.split(':');
    if (!salt || !hex) return false;
    const derived = scryptSync(password, salt, 32);
    const expected = Buffer.from(hex, 'hex');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  }

  private mapUser(row: UserRow): AuthUser {
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      title: row.title,
      role: row.role,
      initials: row.initials,
      theme: row.theme === 'light' ? 'light' : 'dark',
    };
  }
}
