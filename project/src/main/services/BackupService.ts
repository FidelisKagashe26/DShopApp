// src/main/services/BackupService.ts
import { app } from 'electron';
import { existsSync, mkdirSync, copyFileSync } from 'fs';
import { join, basename } from 'path';
import { DatabaseService } from '../database/DatabaseService';

export class BackupService {
  private backupsDir: string;
  // If your DatabaseService exposes a path getter, use it here instead of guessing names
  private dbFilename = 'app.db';

  constructor(private db: DatabaseService) {
    const userData = app.getPath('userData');
    this.backupsDir = join(userData, 'backups');
    if (!existsSync(this.backupsDir)) mkdirSync(this.backupsDir, { recursive: true });
  }

  /**
   * Return the full path to the live DB file.
   * Adjust this if your DatabaseService stores the DB somewhere else
   * (e.g., expose a db.getDatabasePath()).
   */
  private getLiveDbPath(): string {
    // Common pattern: DatabaseService places DB under userData
    const userData = app.getPath('userData');
    return join(userData, this.dbFilename);
  }

  async create(): Promise<string> {
    const liveDbPath = this.getLiveDbPath();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupName = `backup-${stamp}-${basename(liveDbPath)}`;
    const dest = join(this.backupsDir, backupName);
    copyFileSync(liveDbPath, dest);
    return dest;
  }

  async restore(filePath: string): Promise<boolean> {
    const liveDbPath = this.getLiveDbPath();
    copyFileSync(filePath, liveDbPath);
    // If your DatabaseService needs a reopen after restore, call it here
    // this.db.reopen?.();
    return true;
  }

  /**
   * You can wire this to node-cron if you want real scheduling;
   * for now it’s a stub the app can call safely.
   */
  scheduleAutomaticBackups(enabled: boolean = true): boolean {
    // no-op stub; return true to indicate it's "configured"
    return enabled;
  }
}

export default BackupService;
