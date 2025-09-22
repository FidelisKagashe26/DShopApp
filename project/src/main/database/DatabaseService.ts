import Database from 'better-sqlite3';
import { join } from 'path';
import { app } from 'electron';
import { readFileSync, existsSync } from 'fs';
import { v4 as uuidv4 } from 'uuid';

type Row = Record<string, unknown>;
type BindParams = ReadonlyArray<unknown>;

export class DatabaseService {
  private db: Database.Database | null = null;
  private dbPath: string;

  constructor() {
    const userDataPath = app.getPath('userData');
    this.dbPath = join(userDataPath, 'pos_business.db');
  }

  initialize(): void {
    try {
      this.db = new Database(this.dbPath, { verbose: console.log });

      // Enable foreign keys
      this.db.pragma('foreign_keys = ON');

      // Create tables from schema
      this.createTables();

      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Database initialization failed:', error);
      throw error;
    }
  }

  private createTables(): void {
    if (!this.db) throw new Error('Database not initialized');

    const schemaPath = join(__dirname, 'schema.sql');
    if (!existsSync(schemaPath)) {
      throw new Error('Database schema file not found');
    }

    const schema = readFileSync(schemaPath, 'utf-8');
    this.db.exec(schema);
  }

  query<T extends Row = Row>(sql: string, params: BindParams = []): T[] {
    if (!this.db) throw new Error('Database not initialized');

    try {
      const stmt = this.db.prepare<unknown[], T>(sql);
      // better-sqlite3 expects rest params, not an array
      return stmt.all(...(params as unknown[]));
    } catch (error) {
      console.error('Query error:', error, { sql, params });
      throw error;
    }
  }

  run(sql: string, params: BindParams = []): Database.RunResult {
    if (!this.db) throw new Error('Database not initialized');

    try {
      const stmt = this.db.prepare(sql);
      return stmt.run(...(params as unknown[]));
    } catch (error) {
      console.error('Run error:', error, { sql, params });
      throw error;
    }
  }

  get<T extends Row = Row>(sql: string, params: BindParams = []): T | undefined {
    if (!this.db) throw new Error('Database not initialized');

    try {
      const stmt = this.db.prepare<unknown[], T>(sql);
      return stmt.get(...(params as unknown[]));
    } catch (error) {
      console.error('Get error:', error, { sql, params });
      throw error;
    }
  }

  transaction(callback: () => void): void {
    if (!this.db) throw new Error('Database not initialized');
    const tx = this.db.transaction(callback);
    tx();
  }

  backup(filePath: string): void {
    if (!this.db) throw new Error('Database not initialized');

    try {
      this.db.backup(filePath);
      console.log(`Database backed up to: ${filePath}`);
    } catch (error) {
      console.error('Backup error:', error);
      throw error;
    }
  }

  restore(filePath: string): void {
    if (!this.db) throw new Error('Database not initialized');

    try {
      const backupDb = new Database(filePath);
      backupDb.backup(this.dbPath);
      backupDb.close();

      // Reinitialize with restored data
      this.db.close();
      this.initialize();

      console.log(`Database restored from: ${filePath}`);
    } catch (error) {
      console.error('Restore error:', error);
      throw error;
    }
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  // Utility methods
  generateId(): string {
    return uuidv4();
  }

  getCurrentTimestamp(): string {
    return new Date().toISOString();
  }
}
