// src/main/main.ts
import { app, BrowserWindow, Menu, shell, net } from 'electron';
import path from 'node:path';
import { DatabaseService } from './database/DatabaseService';
import { registerIpcHandlers } from './ipc/handlers';
import { createApplicationMenu } from './menu';

const isDev =
  process.env.NODE_ENV === 'development' ||
  process.argv.includes('--dev') ||
  !app.isPackaged;

class MainApp {
  private mainWindow: BrowserWindow | null = null;

  // Initialize here to satisfy strictPropertyInitialization (fixes TS2564)
  private readonly databaseService: DatabaseService = new DatabaseService();

  constructor() {
    // single instance
    const gotLock = app.requestSingleInstanceLock();
    if (!gotLock) {
      app.quit();
      return;
    }
    app.on('second-instance', () => {
      if (this.mainWindow) {
        if (this.mainWindow.isMinimized()) this.mainWindow.restore();
        this.mainWindow.focus();
      }
    });

    app.whenReady().then(() => this.init());

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') app.quit();
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void this.createWindow();
    });
  }

  private async init(): Promise<void> {
    // Initialize DB (no `any` casts)
    try {
      // If initialize() is sync, await is harmless; if async, it waits properly.
      await this.databaseService.initialize();
    } catch (e) {
      console.error('Database initialization failed:', e);
    }

    // IPC after DB is ready
    registerIpcHandlers(this.databaseService);

    // Window + menu
    await this.createWindow();
    const menu = createApplicationMenu();
    Menu.setApplicationMenu(menu);
  }

  private getPreloadPath(): string {
    return path.join(__dirname, 'preload.js');
  }

  private async createWindow(): Promise<void> {
    this.mainWindow = new BrowserWindow({
      width: 1400,
      height: 900,
      minWidth: 1200,
      minHeight: 700,
      show: false,
      titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
      backgroundColor: '#111827',
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: this.getPreloadPath(),
      },
    });

    // Open external links in default browser
    this.mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('http:') || url.startsWith('https:')) {
        shell.openExternal(url);
      }
      return { action: 'deny' };
    });

    // Prevent navigation off our app (except Vite in dev)
    this.mainWindow.webContents.on('will-navigate', (event, url) => {
      const allowed =
        (isDev && url.startsWith('http://localhost:5173')) ||
        url.startsWith('file://');
      if (!allowed) {
        event.preventDefault();
        shell.openExternal(url);
      }
    });

    if (isDev) {
      const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
      try {
        await this.waitForUrl(devUrl, 20000);
      } catch {
        console.warn('Vite dev server not reachable yet, trying to load anyway…');
      }
      await this.mainWindow.loadURL(devUrl);
      this.mainWindow.webContents.openDevTools({ mode: 'detach' });
    } else {
      await this.mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
    }

    this.mainWindow.once('ready-to-show', () => this.mainWindow?.show());
    this.mainWindow.on('closed', () => (this.mainWindow = null));
  }

  // Wait for a URL (Vite) to respond with 2xx/3xx
  private waitForUrl(url: string, timeoutMs = 10000): Promise<void> {
    const start = Date.now();

    return new Promise((resolve, reject) => {
      const attempt = () => {
        const req = net.request({ method: 'HEAD', url });
        req.on('response', (res) => {
          const code = res.statusCode ?? 0;
          if (code >= 200 && code < 400) resolve();
          else retry();
        });
        req.on('error', retry);
        req.end();
      };

      const retry = () => {
        if (Date.now() - start > timeoutMs) reject(new Error('Timeout'));
        else setTimeout(attempt, 300);
      };

      attempt();
    });
  }
}

// bootstrap
new MainApp();
