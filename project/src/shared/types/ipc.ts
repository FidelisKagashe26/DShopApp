import type {
  User, Customer, Product, Sale, Payment, ShopProfile,
  ReportParams, SalesReportData, ProfitLossReport, CartItem, LoginCredentials
} from './index';

// Input used by POS sale processing
export type PosProcessSaleInput = {
  customerId?: string;
  userId: string;
  paymentMethod: string;
  paidAmount: number;
  discountAmount?: number;
  notes?: string;
};

// Minimal shape used by the customer statement IPC
export interface CustomerStatementData {
  customer: Pick<Customer, 'id' | 'name' | 'address'>;
  startDate: string;
  endDate: string;
  openingBalance: number;
  closingBalance: number;
  invoices: Array<{
    invoice_date: string;
    invoice_number: string;
    total_amount: number;
    balance_due: number;
  }>;
  payments: Array<{
    payment_date: string;
    reference_number?: string;
    amount: number;
  }>;
}

// IPC API interface that will be exposed to the renderer
export interface IpcApi {
  // Database operations
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
  run(sql: string, params?: unknown[]): Promise<void>;
  all<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
  get<T = unknown>(sql: string, params?: unknown[]): Promise<T | null>;

  // POS operations
  pos: {
    createSale: (sale: Partial<Sale>) => Promise<Sale>;
    searchProducts: (term: string) => Promise<Product[]>;
    addToCart: (productId: string, quantity: number) => Promise<CartItem[]>;
    removeFromCart: (productId: string) => Promise<CartItem[]>;
    clearCart: () => Promise<void>;
    getCart: () => Promise<CartItem[]>;
    processSale: (saleData: PosProcessSaleInput) => Promise<Sale>;
  };

  // Customer operations
  customers: {
    getAll: () => Promise<Customer[]>;
    getById: (id: string) => Promise<Customer | null>;
    create: (customer: Partial<Customer>) => Promise<Customer>;
    update: (id: string, customer: Partial<Customer>) => Promise<Customer>;
    delete: (id: string) => Promise<boolean>;
    getBalance: (id: string) => Promise<number>;
    recordPayment: (payment: Partial<Payment>) => Promise<Payment>;
  };

  // Inventory operations
  inventory: {
    getAll: () => Promise<Product[]>;
    getById: (id: string) => Promise<Product | null>;
    create: (product: Partial<Product>) => Promise<Product>;
    update: (id: string, product: Partial<Product>) => Promise<Product>;
    delete: (id: string) => Promise<boolean>;
    adjustStock: (
      productId: string,
      adjustment: { quantity: number; reason: string }
    ) => Promise<boolean>;
    getLowStock: () => Promise<Product[]>;
    importCsv: (filePath: string) => Promise<{ imported: number; errors: string[] }>;
    exportCsv: (filePath: string) => Promise<boolean>;
  };

  // Report operations
  reports: {
    generateSalesReport: (params: ReportParams) => Promise<SalesReportData>;
    generateProfitLoss: (params: ReportParams) => Promise<ProfitLossReport>;
    generateCustomerStatement: (
      customerId: string,
      params: ReportParams
    ) => Promise<CustomerStatementData>;
    exportToPdf: (reportData: unknown, type: string) => Promise<string>;
    exportToCsv: (reportData: unknown, type: string) => Promise<string>;
  };

  // Settings operations
  settings: {
    get: (key: string) => Promise<unknown>;
    set: (key: string, value: unknown) => Promise<boolean>;
    getShopProfile: () => Promise<ShopProfile>;
    updateShopProfile: (profile: Partial<ShopProfile>) => Promise<ShopProfile>;
  };

  // Backup operations
  backup: {
    create: () => Promise<string>;
    restore: (filePath: string) => Promise<boolean>;
    scheduleAutoBackup: (enabled: boolean) => Promise<boolean>;
  };

  // Authentication
  auth: {
    login: (credentials: LoginCredentials) => Promise<User>;
    logout: () => Promise<void>;
    getCurrentUser: () => Promise<User | null>;
    changePassword: (oldPassword: string, newPassword: string) => Promise<boolean>;
    resetPassword: (recoveryCode: string, newPassword: string) => Promise<boolean>;
  };

  // File operations
  selectFile: (filters?: Array<{ name: string; extensions: string[] }>) => Promise<string | null>;
  selectDirectory: () => Promise<string | null>;

  // Window operations
  minimize: () => Promise<void>;
  maximize: () => Promise<void>;
  close: () => Promise<void>;

  // System
  getAppVersion: () => Promise<string>;
  checkForUpdates: () => Promise<{ hasUpdate: boolean; version: string }>;
}
