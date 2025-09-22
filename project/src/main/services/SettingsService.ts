import { DatabaseService } from '../database/DatabaseService';
import { ShopProfile } from '../../shared/types';

/** Typed shape of a settings row. */
type SettingRow = { value: string };

/** What a settings value can be once parsed. */
export type SettingValue =
  | string
  | number
  | boolean
  | null
  | Record<string, unknown>
  | unknown[];

/** shop_profile DB row (snake_case). */
type ShopProfileRow = {
  id: number;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  tax_id: string | null;
  logo_path: string | null;
  receipt_footer: string | null;
  currency: string;
  timezone: string;
  created_at: string;
  updated_at: string;
};

function mapRowToShopProfile(row: ShopProfileRow): ShopProfile {
  return {
    id: row.id,
    name: row.name,
    address: row.address ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    taxId: row.tax_id ?? '',
    logoPath: row.logo_path ?? '',
    receiptFooter: row.receipt_footer ?? '',
    currency: row.currency,
    timezone: row.timezone,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SettingsService {
  constructor(private db: DatabaseService) {}

  /** Get a setting and (safely) JSON-parse it if possible. */
  async getSetting<T = SettingValue>(key: string): Promise<T | null> {
    const row = this.db.get(
      'SELECT value FROM settings WHERE key = ?',
      [key]
    ) as unknown as SettingRow | undefined;

    if (!row) return null;

    const raw = row.value; // guaranteed string from DB
    try {
      return JSON.parse(raw) as T;
    } catch {
      return (raw as unknown) as T;
    }
  }

  /** Save a setting; objects/arrays are stringified. */
  async setSetting(key: string, value: unknown): Promise<boolean> {
    const stringValue =
      typeof value === 'string' ? value : JSON.stringify(value);

    const existing = this.db.get(
      'SELECT key FROM settings WHERE key = ?',
      [key]
    ) as unknown as { key: string } | undefined;

    if (existing) {
      this.db.run(
        'UPDATE settings SET value = ?, updated_at = ? WHERE key = ?',
        [stringValue, this.db.getCurrentTimestamp(), key]
      );
    } else {
      this.db.run(
        'INSERT INTO settings (key, value, created_at, updated_at) VALUES (?, ?, ?, ?)',
        [key, stringValue, this.db.getCurrentTimestamp(), this.db.getCurrentTimestamp()]
      );
    }

    return true;
    }

  async getShopProfile(): Promise<ShopProfile> {
    const row = this.db.get(
      'SELECT * FROM shop_profile WHERE id = 1'
    ) as unknown as ShopProfileRow | undefined;

    if (!row) {
      // Create and return a default profile if not present
      return this.createDefaultProfile();
    }

    return mapRowToShopProfile(row);
  }

  async updateShopProfile(profileData: Partial<ShopProfile>): Promise<ShopProfile> {
    const now = this.db.getCurrentTimestamp();

    const existing = this.db.get(
      'SELECT id FROM shop_profile WHERE id = 1'
    ) as unknown as { id: number } | undefined;

    if (existing) {
      this.db.run(
        `
        UPDATE shop_profile SET 
          name = ?, address = ?, phone = ?, email = ?, tax_id = ?,
          logo_path = ?, receipt_footer = ?, currency = ?, timezone = ?,
          updated_at = ?
        WHERE id = 1
        `,
        [
          profileData.name,
          profileData.address ?? null,
          profileData.phone ?? null,
          profileData.email ?? null,
          profileData.taxId ?? null,
          profileData.logoPath ?? null,
          profileData.receiptFooter ?? null,
          profileData.currency ?? 'USD',
          profileData.timezone ?? 'UTC',
          now,
        ]
      );
    } else {
      this.db.run(
        `
        INSERT INTO shop_profile (
          id, name, address, phone, email, tax_id, logo_path,
          receipt_footer, currency, timezone, created_at, updated_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          profileData.name,
          profileData.address ?? null,
          profileData.phone ?? null,
          profileData.email ?? null,
          profileData.taxId ?? null,
          profileData.logoPath ?? null,
          profileData.receiptFooter ?? null,
          profileData.currency ?? 'USD',
          profileData.timezone ?? 'UTC',
          now,
          now,
        ]
      );
    }

    return this.getShopProfile();
  }

  private async createDefaultProfile(): Promise<ShopProfile> {
    const now = this.db.getCurrentTimestamp();

    this.db.run(
      `
      INSERT INTO shop_profile (
        id, name, currency, timezone, created_at, updated_at
      ) VALUES (1, ?, ?, ?, ?, ?)
      `,
      ['Your Shop Name', 'USD', 'UTC', now, now]
    );

    return this.getShopProfile();
  }
}
