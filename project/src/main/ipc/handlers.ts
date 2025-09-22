// src/main/ipc/handlers.ts
import { ipcMain, dialog, BrowserWindow, type FileFilter } from 'electron';
import { DatabaseService } from '../database/DatabaseService';
import { PosService } from '../services/PosService';
import { CustomerService } from '../services/CustomerService';
import { InventoryService } from '../services/InventoryService';
import { ReportService } from '../services/ReportService';
import { AuthService } from '../services/AuthService';
import { SettingsService } from '../services/SettingsService';
import { BackupService } from '../services/BackupService';

import type {
  Customer,
  Product,
  ReportParams,
  LoginCredentials,
  SalesReportData,
  ProfitLossReport,
  ShopProfile,
} from '../../shared/types';

type SqlParams = ReadonlyArray<unknown>;

type SalePayload = {
  customerId?: string;
  userId: string;
  paymentMethod: string;
  paidAmount: number;
  discountAmount?: number;
  notes?: string;
};

type StockAdjustmentPayload = { quantity: number; reason: string; userId: string };

/** Infer the *exact* payload and type that ReportService expects (avoids mismatched local aliases) */
type ExportPayload = Parameters<ReportService['exportToPdf']>[0];
type ReportType = Parameters<ReportService['exportToPdf']>[1];

/** Narrow unknown report data to ExportPayload without using `any` */
function toExportPayload(type: ReportType, data: unknown): ExportPayload {
  switch (type) {
    case 'sales':
      return data as Extract<ExportPayload, SalesReportData>;
    case 'profit-loss':
      return data as Extract<ExportPayload, ProfitLossReport>;
    case 'customer-statement':
    default:
      // whatever the service's CustomerStatementData shape is, it's included in ExportPayload
      return data as Exclude<ExportPayload, SalesReportData | ProfitLossReport>;
  }
}

export function registerIpcHandlers(databaseService: DatabaseService): void {
  const posService = new PosService(databaseService);
  const customerService = new CustomerService(databaseService);
  const inventoryService = new InventoryService(databaseService);
  const reportService = new ReportService(databaseService);
  const authService = new AuthService(databaseService);
  const settingsService = new SettingsService(databaseService);
  const backupService = new BackupService(databaseService);

  // Database operations
  ipcMain.handle('db:query', async (_e, sql: string, params: SqlParams = []) => {
    return databaseService.query(sql, params);
  });

  ipcMain.handle('db:run', async (_e, sql: string, params: SqlParams = []) => {
    return databaseService.run(sql, params);
  });

  ipcMain.handle('db:all', async (_e, sql: string, params: SqlParams = []) => {
    return databaseService.query(sql, params);
  });

  ipcMain.handle('db:get', async (_e, sql: string, params: SqlParams = []) => {
    return databaseService.get(sql, params);
  });

  // POS operations
  ipcMain.handle('pos:create-sale', async (_e, sale: SalePayload) => {
    return posService.processSale(sale);
  });

  ipcMain.handle('pos:search-products', async (_e, term: string) => {
    return posService.searchProducts(term);
  });

  ipcMain.handle('pos:add-to-cart', async (_e, productId: string, quantity: number) => {
    return posService.addToCart(productId, quantity);
  });

  ipcMain.handle('pos:remove-from-cart', async (_e, productId: string) => {
    return posService.removeFromCart(productId);
  });

  ipcMain.handle('pos:clear-cart', async () => {
    return posService.clearCart();
  });

  ipcMain.handle('pos:get-cart', async () => {
    return posService.getCart();
  });

  ipcMain.handle('pos:process-sale', async (_e, saleData: SalePayload) => {
    return posService.processSale(saleData);
  });

  // Customer operations
  ipcMain.handle('customers:get-all', async () => {
    return customerService.getAllCustomers();
  });

  ipcMain.handle('customers:get-by-id', async (_e, id: string) => {
    return customerService.getCustomerById(id);
  });

  ipcMain.handle('customers:create', async (_e, customer: Partial<Customer>) => {
    return customerService.createCustomer(customer);
  });

  ipcMain.handle('customers:update', async (_e, id: string, customer: Partial<Customer>) => {
    return customerService.updateCustomer(id, customer);
  });

  ipcMain.handle('customers:delete', async (_e, id: string) => {
    return customerService.deleteCustomer(id);
  });

  ipcMain.handle('customers:get-balance', async (_e, id: string) => {
    return customerService.getCustomerBalance(id);
  });

  // Map paidAmount -> amount for CustomerService
  ipcMain.handle(
    'customers:record-payment',
    async (
      _e,
      payment: {
        customerId?: string;
        userId: string;
        paymentMethod: string;
        paidAmount: number;
        discountAmount?: number;
        notes?: string;
        invoiceId?: string;
        paymentDate?: string;
        referenceNumber?: string;
      },
    ) => {
      if (!payment.customerId) {
        throw new Error('customerId is required to record a payment');
      }
      return customerService.recordPayment({
        customerId: payment.customerId,
        amount: payment.paidAmount,
        paymentMethod: payment.paymentMethod,
        userId: payment.userId,
        invoiceId: payment.invoiceId,
        paymentDate: payment.paymentDate,
        referenceNumber: payment.referenceNumber,
        notes: payment.notes,
      });
    },
  );

  // Inventory operations
  ipcMain.handle('inventory:get-all', async () => {
    return inventoryService.getAllProducts();
  });

  ipcMain.handle('inventory:get-by-id', async (_e, id: string) => {
    return inventoryService.getProductById(id);
  });

  ipcMain.handle('inventory:create', async (_e, product: Partial<Product>) => {
    return inventoryService.createProduct(product);
  });

  ipcMain.handle('inventory:update', async (_e, id: string, product: Partial<Product>) => {
    return inventoryService.updateProduct(id, product);
  });

  ipcMain.handle('inventory:delete', async (_e, id: string) => {
    return inventoryService.deleteProduct(id);
  });

  ipcMain.handle(
    'inventory:adjust-stock',
    async (_e, productId: string, adjustment: StockAdjustmentPayload) => {
      return inventoryService.adjustStock(productId, adjustment);
    },
  );

  ipcMain.handle('inventory:get-low-stock', async () => {
    return inventoryService.getLowStockProducts();
  });

  ipcMain.handle('inventory:import-csv', async (_e, filePath: string) => {
    return inventoryService.importFromCsv(filePath);
  });

  ipcMain.handle('inventory:export-csv', async (_e, filePath: string) => {
    return inventoryService.exportToCsv(filePath);
  });

  // Reports
  ipcMain.handle('reports:sales-report', async (_e, params: ReportParams) => {
    return reportService.generateSalesReport(params);
  });

  ipcMain.handle('reports:profit-loss', async (_e, params: ReportParams) => {
    return reportService.generateProfitLossReport(params);
  });

  ipcMain.handle('reports:customer-statement', async (_e, customerId: string, params: ReportParams) => {
    return reportService.generateCustomerStatement(customerId, params);
  });

  // Export handlers — infer & narrow to exactly what ReportService expects (no `any`)
  ipcMain.handle('reports:export-pdf', async (_e, reportData: unknown, type: ReportType) => {
    return reportService.exportToPdf(toExportPayload(type, reportData), type);
  });

  ipcMain.handle('reports:export-csv', async (_e, reportData: unknown, type: ReportType) => {
    return reportService.exportToCsv(toExportPayload(type, reportData), type);
  });

  // Authentication
  ipcMain.handle('auth:login', async (_e, credentials: LoginCredentials) => {
    return authService.login(credentials);
  });

  ipcMain.handle('auth:logout', async () => {
    return authService.logout();
  });

  ipcMain.handle('auth:current-user', async () => {
    return authService.getCurrentUser();
  });

  ipcMain.handle('auth:change-password', async (_e, oldPassword: string, newPassword: string) => {
    return authService.changePassword(oldPassword, newPassword);
  });

  ipcMain.handle('auth:reset-password', async (_e, recoveryCode: string, newPassword: string) => {
    return authService.resetPassword(recoveryCode, newPassword);
  });

  // Settings
  ipcMain.handle('settings:get', async (_e, key: string) => {
    return settingsService.getSetting(key);
  });

  ipcMain.handle('settings:set', async (_e, key: string, value: unknown) => {
    return settingsService.setSetting(key, value);
  });

  ipcMain.handle('settings:get-shop-profile', async () => {
    return settingsService.getShopProfile();
  });

  ipcMain.handle('settings:update-shop-profile', async (_e, profile: Partial<ShopProfile>) => {
    return settingsService.updateShopProfile(profile);
  });

  // Backup
  ipcMain.handle('backup:create', async () => {
    return backupService.create();
  });

  ipcMain.handle('backup:restore', async (_e, filePath: string) => {
    return backupService.restore(filePath);
  });

  ipcMain.handle('backup:schedule-auto', async (_e, enabled: boolean) => {
    return backupService.scheduleAutomaticBackups(enabled);
  });

  // File operations
  ipcMain.handle('file:select', async (_e, filters?: FileFilter[]) => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: filters ?? [{ name: 'All Files', extensions: ['*'] }],
    });
    return result.canceled ? null : result.filePaths[0] ?? null;
  });

  ipcMain.handle('file:select-directory', async () => {
    const result = await dialog.showOpenDialog({ properties: ['openDirectory'] });
    return result.canceled ? null : result.filePaths[0] ?? null;
  });

  // Window operations
  ipcMain.handle('window:minimize', () => {
    const window = BrowserWindow.getFocusedWindow();
    window?.minimize();
  });

  ipcMain.handle('window:maximize', () => {
    const window = BrowserWindow.getFocusedWindow();
    if (window?.isMaximized()) window.unmaximize();
    else window?.maximize();
  });

  ipcMain.handle('window:close', () => {
    const window = BrowserWindow.getFocusedWindow();
    window?.close();
  });

  // System
  ipcMain.handle('app:version', () => {
    return process.env.npm_package_version || '1.0.0';
  });

  ipcMain.handle('app:check-updates', async () => {
    return { hasUpdate: false, version: '1.0.0' };
  });
}
