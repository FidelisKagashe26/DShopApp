import React, { useState, useEffect } from 'react';
import {
  DollarSign, ShoppingCart, Users, Package,
  AlertTriangle, TrendingUp, Calendar, ArrowUp
} from 'lucide-react';
import { DashboardStats, SalesChartData } from '../../shared/types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

// ---- Types for the IPC DB bridge (no 'any') ----
type DBRow = Record<string, unknown>;
type IpcDb = {
  get<T extends DBRow = DBRow>(sql: string, params?: unknown[]): Promise<T>;
  query<T extends DBRow = DBRow>(sql: string, params?: unknown[]): Promise<T[]>;
};
// If your preload exposes window.electronAPI.db at runtime but your TS type doesn't include it,
// assert a local, typed handle so TS stops complaining (no-explicit-any compliant):
const db = (window.electronAPI as unknown as { db: IpcDb }).db;

// Error -> message helper
const getErrorMessage = (e: unknown): string => {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try { return JSON.stringify(e); } catch { return String(e); }
};

// Shape of rows returned by the sales chart query
type SalesRow = {
  date: string;      // e.g. '2025-09-15'
  sales: number;     // SUM(total_amount)
  cost: number;      // SUM(si.quantity * p.cost_price)
};

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats>({
    todaySales: 0,
    weeklySales: 0,
    monthlySales: 0,
    totalCustomers: 0,
    lowStockCount: 0,
    outstandingInvoices: 0,
    totalDebt: 0
  });
  const [salesChart, setSalesChart] = useState<SalesChartData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setIsLoading(true);

      // Build ranges from a fresh "now" so we don't mutate shared Date
      const now = new Date();

      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);

      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);

      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

      // Today's sales
      const todaySalesResult = await db.get<{ total: number }>(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM sales
        WHERE sale_date BETWEEN ? AND ? AND status = 'completed'
      `, [todayStart.toISOString(), todayEnd.toISOString()]);

      // Weekly sales
      const weeklySalesResult = await db.get<{ total: number }>(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM sales
        WHERE sale_date >= ? AND status = 'completed'
      `, [weekStart.toISOString()]);

      // Monthly sales
      const monthlySalesResult = await db.get<{ total: number }>(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM sales
        WHERE sale_date >= ? AND status = 'completed'
      `, [monthStart.toISOString()]);

      // Total customers
      const customersResult = await db.get<{ count: number }>(`
        SELECT COUNT(*) as count FROM customers WHERE is_active = 1
      `);

      // Low stock products
      const lowStockResult = await db.get<{ count: number }>(`
        SELECT COUNT(*) as count
        FROM products
        WHERE is_active = 1 AND current_stock <= min_stock_level
      `);

      // Outstanding invoices
      const outstandingResult = await db.get<{ count: number; debt: number }>(`
        SELECT COUNT(*) as count, COALESCE(SUM(balance_due), 0) as debt
        FROM invoices
        WHERE status IN ('sent', 'overdue') AND balance_due > 0
      `);

      // Sales chart data (last 7 days)
      const chartRows = await db.query<SalesRow>(`
        SELECT
          DATE(s.sale_date) as date,
          COALESCE(SUM(s.total_amount), 0) as sales,
          COALESCE(SUM(si.quantity * p.cost_price), 0) as cost
        FROM sales s
        LEFT JOIN sale_items si ON s.id = si.sale_id
        LEFT JOIN products p ON si.product_id = p.id
        WHERE s.sale_date >= ? AND s.status = 'completed'
        GROUP BY DATE(s.sale_date)
        ORDER BY date DESC
        LIMIT 7
      `, [new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()]);

      setStats({
        todaySales: Number(todaySalesResult?.total ?? 0),
        weeklySales: Number(weeklySalesResult?.total ?? 0),
        monthlySales: Number(monthlySalesResult?.total ?? 0),
        totalCustomers: Number(customersResult?.count ?? 0),
        lowStockCount: Number(lowStockResult?.count ?? 0),
        outstandingInvoices: Number(outstandingResult?.count ?? 0),
        totalDebt: Number(outstandingResult?.debt ?? 0)
      });

      const processedChartData: SalesChartData[] = chartRows
        .map((item) => ({
          date: new Date(String(item.date)).toLocaleDateString('en-US', { weekday: 'short' }),
          sales: Number(item.sales ?? 0),
          profit: Number(item.sales ?? 0) - Number(item.cost ?? 0)
        }))
        .reverse();

      setSalesChart(processedChartData);
    } catch (error: unknown) {
      console.error('Failed to load dashboard data:', getErrorMessage(error));
      // Optional: surface to UI with a toast
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Welcome back! Here's what's happening with your business today.
          </p>
        </div>
        <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
          <Calendar className="h-4 w-4 mr-2" />
          {new Date().toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Today's Sales */}
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Today's Sales
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {formatCurrency(stats.todaySales)}
              </p>
            </div>
            <div className="p-3 bg-green-100 dark:bg-green-900/20 rounded-lg">
              <DollarSign className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
          </div>
          <div className="mt-2 flex items-center text-sm">
            <ArrowUp className="h-4 w-4 text-green-500 mr-1" />
            <span className="text-green-600 dark:text-green-400">
              vs yesterday
            </span>
          </div>
        </div>

        {/* Weekly Sales */}
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Weekly Sales
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {formatCurrency(stats.weeklySales)}
              </p>
            </div>
            <div className="p-3 bg-blue-100 dark:bg-blue-900/20 rounded-lg">
              <TrendingUp className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <div className="mt-2 flex items-center text-sm">
            <ArrowUp className="h-4 w-4 text-blue-500 mr-1" />
            <span className="text-blue-600 dark:text-blue-400">
              Last 7 days
            </span>
          </div>
        </div>

        {/* Total Customers */}
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Total Customers
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.totalCustomers.toLocaleString()}
              </p>
            </div>
            <div className="p-3 bg-purple-100 dark:bg-purple-900/20 rounded-lg">
              <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          <div className="mt-2 flex items-center text-sm">
            <span className="text-gray-600 dark:text-gray-400">
              Active customers
            </span>
          </div>
        </div>

        {/* Low Stock Alert */}
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                Low Stock Items
              </p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">
                {stats.lowStockCount}
              </p>
            </div>
            <div className="p-3 bg-orange-100 dark:bg-orange-900/20 rounded-lg">
              <AlertTriangle className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            </div>
          </div>
          <div className="mt-2 flex items-center text-sm">
            <span className="text-orange-600 dark:text-orange-400">
              Needs attention
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Sales Overview
            </h3>
            <div className="flex items-center space-x-4 text-sm">
              <div className="flex items-center">
                <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                <span className="text-gray-600 dark:text-gray-400">Sales</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                <span className="text-gray-600 dark:text-gray-400">Profit</span>
              </div>
            </div>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesChart}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200 dark:stroke-gray-700" />
                <XAxis dataKey="date" className="text-gray-600 dark:text-gray-400" />
                <YAxis className="text-gray-600 dark:text-gray-400" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--tw-bg-white)',
                    border: '1px solid var(--tw-border-gray-200)',
                    borderRadius: '8px'
                  }}
                  formatter={(value: number) => [formatCurrency(value), '']}
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="#3B82F6"
                  strokeWidth={2}
                  dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="profit"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={{ fill: '#10B981', strokeWidth: 2, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Quick Stats */}
        <div className="space-y-6">
          {/* Outstanding Debt */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Outstanding Receivables
            </h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Unpaid Invoices
                </span>
                <span className="font-semibold text-gray-900 dark:text-white">
                  {stats.outstandingInvoices}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Total Amount
                </span>
                <span className="font-semibold text-red-600 dark:text-red-400">
                  {formatCurrency(stats.totalDebt)}
                </span>
              </div>
            </div>
          </div>

          {/* Monthly Progress */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Monthly Progress
            </h3>
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    Sales Target
                  </span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {formatCurrency(stats.monthlySales)} / {formatCurrency(50000)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min((stats.monthlySales / 50000) * 100, 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Quick Actions
            </h3>
            <div className="space-y-2">
              <button className="w-full text-left p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                <div className="flex items-center">
                  <ShoppingCart className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-3" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    New Sale (F1)
                  </span>
                </div>
              </button>
              <button className="w-full text-left p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                <div className="flex items-center">
                  <Package className="h-5 w-5 text-green-600 dark:text-green-400 mr-3" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    Manage Inventory
                  </span>
                </div>
              </button>
              <button className="w-full text-left p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                <div className="flex items-center">
                  <Users className="h-5 w-5 text-purple-600 dark:text-purple-400 mr-3" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    Add Customer
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
