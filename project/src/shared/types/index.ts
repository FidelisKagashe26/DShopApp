// Core business types
export interface User {
  id: string;
  username: string;
  email?: string;
  role: 'admin' | 'cashier';
  isActive: boolean;
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  creditLimit: number;
  currentBalance: number;
  paymentTerms: number;
  isActive: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
  paymentTerms: number;
  isActive: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  parentId?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  sku: string;
  barcode?: string;
  categoryId?: string;
  supplierId?: string;
  costPrice: number;
  sellingPrice: number;
  taxRate: number;
  currentStock: number;
  minStockLevel: number;
  maxStockLevel: number;
  unit: string;
  isActive: boolean;
  imagePath?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Sale {
  id: string;
  customerId?: string;
  userId: string;
  saleDate: string;
  status: 'draft' | 'completed' | 'cancelled' | 'refunded';
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod?: string;
  paymentReference?: string;
  notes?: string;
  receiptPrinted: boolean;
  items: SaleItem[];
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  id: string;
  saleId: string;
  productId: string;
  product?: Product;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  lineTotal: number;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
  lineTotal: number;
}

export interface Invoice {
  id: string;
  customerId: string;
  customer?: Customer;
  saleId?: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  customerId?: string;
  invoiceId?: string;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  referenceNumber?: string;
  notes?: string;
  userId: string;
  createdAt: string;
}

export interface ShopProfile {
  id: number;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  taxId?: string;
  logoPath?: string;
  receiptFooter?: string;
  currency: string;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

// Dashboard types
export interface DashboardStats {
  todaySales: number;
  weeklySales: number;
  monthlySales: number;
  totalCustomers: number;
  lowStockCount: number;
  outstandingInvoices: number;
  totalDebt: number;
}

export interface SalesChartData {
  date: string;
  sales: number;
  profit: number;
}

// Report types
export interface ReportParams {
  startDate: string;
  endDate: string;
  customerId?: string;
  categoryId?: string;
  productId?: string;
}

export interface SalesReportData {
  totalSales: number;
  totalProfit: number;
  averageOrderValue: number;
  totalTransactions: number;
  topProducts: Array<{
    productName: string;
    quantity: number;
    revenue: number;
  }>;
  salesByCategory: Array<{
    categoryName: string;
    sales: number;
    profit: number;
  }>;
  dailySales: SalesChartData[];
}

export interface ProfitLossReport {
  revenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  grossMarginPercentage: number;
  expenses: number;
  netProfit: number;
  netMarginPercentage: number;
}

// Theme types
export type ThemeMode = 'light' | 'dark';

export interface ThemeContextType {
  theme: ThemeMode;
  toggleTheme: () => void;
}

// Auth types
export interface LoginCredentials {
  username: string;
  password: string;
}

export interface AuthContextType {
  user: User | null;
  login: (credentials: LoginCredentials) => Promise<User>;
  logout: () => void;
  isAuthenticated: boolean;
}

// API Response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}