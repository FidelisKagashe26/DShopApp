import { DatabaseService } from '../database/DatabaseService';
import { User, LoginCredentials } from '../../shared/types';
import * as crypto from 'crypto';

// The exact columns your `users` table returns
interface DbUserRow {
  id: string;
  username: string;
  email?: string | null;
  password_hash: string;
  role: string;
  is_active: 0 | 1;
  last_login?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  recovery_code?: string | null;
  manufacturer_code?: string | null;
}

// Map a DB row to your shared `User` type
function mapDbUserToUser(row: DbUserRow, nowISO: string): User {
  return {
    id: row.id,
    username: row.username,
    // If your `User.role` is an enum, you can cast here:
    role: (row.role as unknown) as User['role'],
    isActive: !!row.is_active,
    email: row.email ?? undefined,
    // Add the rest according to your `User` definition:
    // If these fields don't exist in your `User`, just remove them.
    lastLogin: row.last_login ?? undefined,
    createdAt: row.created_at ?? nowISO,
    updatedAt: row.updated_at ?? nowISO,
  } as User;
}

export class AuthService {
  private currentUser: User | null = null;

  constructor(private db: DatabaseService) {}

  async login(credentials: LoginCredentials): Promise<User> {
    const { username, password } = credentials;

    const row = this.db.get(
      'SELECT * FROM users WHERE username = ? AND is_active = 1',
      [username]
    ) as DbUserRow | undefined;

    if (!row) {
      throw new Error('Invalid username or password');
    }

    // In production use bcrypt/argon2; this is a simple demo hash
    const hashedPassword = this.hashPassword(password);
    if (row.password_hash !== hashedPassword) {
      throw new Error('Invalid username or password');
    }

    // Update last login
    const now = this.db.getCurrentTimestamp();
    this.db.run('UPDATE users SET last_login = ? WHERE id = ?', [now, row.id]);

    // Build a typed `User` without the password_hash
    this.currentUser = mapDbUserToUser(row, now);
    return this.currentUser;
  }

  async logout(): Promise<void> {
    this.currentUser = null;
  }

  async getCurrentUser(): Promise<User | null> {
    return this.currentUser;
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<boolean> {
    if (!this.currentUser) {
      throw new Error('No user logged in');
    }

    const row = this.db.get('SELECT * FROM users WHERE id = ?', [
      this.currentUser.id,
    ]) as DbUserRow | undefined;

    if (!row) {
      throw new Error('User not found');
    }

    const hashedOldPassword = this.hashPassword(oldPassword);
    if (row.password_hash !== hashedOldPassword) {
      throw new Error('Invalid current password');
    }

    const hashedNewPassword = this.hashPassword(newPassword);
    this.db.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [
      hashedNewPassword,
      this.db.getCurrentTimestamp(),
      this.currentUser.id,
    ]);

    return true;
    }

  async resetPassword(recoveryCode: string, newPassword: string): Promise<boolean> {
    // Check recovery code OR manufacturer code
    const row = this.db.get(
      'SELECT * FROM users WHERE recovery_code = ? OR manufacturer_code = ?',
      [recoveryCode, recoveryCode]
    ) as DbUserRow | undefined;

    if (!row) {
      throw new Error('Invalid recovery code');
    }

    const hashedNewPassword = this.hashPassword(newPassword);
    this.db.run('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [
      hashedNewPassword,
      this.db.getCurrentTimestamp(),
      row.id,
    ]);

    return true;
  }

  private hashPassword(password: string): string {
    // Replace with bcrypt/argon2 in production
    return crypto.createHash('sha256').update(password + 'salt').digest('hex');
  }
}
