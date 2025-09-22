import React, { useState } from 'react';
import { FileText, Download, Calendar, DollarSign, TrendingUp, Users, Package } from 'lucide-react';
import {
  ReportParams,
  SalesReportData,
  ProfitLossReport,
  Product,
  Customer,
} from '../../shared/types';
import LoadingSpinner from '../components/LoadingSpinner';

type ActiveReport = 'sales' | 'profit-loss' | 'inventory' | 'customers';
type ReportUnion = SalesReportData | ProfitLossReport | Product[] | Customer[] | null;

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState<ActiveReport>('sales');
  const [isLoading, setIsLoading] = useState(false);
  const [reportData, setReportData] = useState<ReportUnion>(null);
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });

  const reportTypes: Array<{
    id: ActiveReport;
    name: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
    description: string;
  }> = [
    { id: 'sales', name: 'Sales Report', icon: DollarSign, description: 'Detailed sales analysis' },
    { id: 'profit-loss', name: 'Profit & Loss', icon: TrendingUp, description: 'Financial performance' },
    { id: 'inventory', name: 'Inventory Report', icon: Package, description: 'Stock levels and movements' },
    { id: 'customers', name: 'Customer Report', icon: Users, description: 'Customer analysis' },
  ];

  const generateReport = async () => {
    try {
      setIsLoading(true);

      const params: ReportParams = {
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      };

      let data: Exclude<ReportUnion, null>;
      switch (activeReport) {
        case 'sales':
          data = await window.electronAPI!.reports.generateSalesReport(params);
          break;
        case 'profit-loss':
          data = await window.electronAPI!.reports.generateProfitLoss(params);
          break;
        case 'inventory':
          data = await window.electronAPI!.inventory.getAll();
          break;
        case 'customers':
          data = await window.electronAPI!.customers.getAll();
          break;
        default:
          throw new Error('Unknown report type');
      }

      setReportData(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate report';
      console.error('Failed to generate report:', err);
      alert(`Failed to generate report: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const exportToPDF = async () => {
    if (!reportData) return;

    try {
      const filePath = await window.electronAPI!.reports.exportToPdf(reportData, activeReport);
      alert(`Report exported to: ${filePath}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to export PDF';
      console.error('Failed to export PDF:', err);
      alert(`Failed to export PDF: ${message}`);
    }
  };

  const exportToCSV = async () => {
    if (!reportData) return;

    try {
      const filePath = await window.electronAPI!.reports.exportToCsv(reportData, activeReport);
      alert(`Report exported to: ${filePath}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to export CSV';
      console.error('Failed to export CSV:', err);
      alert(`Failed to export CSV: ${message}`);
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);

  const renderSalesReport = () => {
    if (!reportData || activeReport !== 'sales') return null;
    const data = reportData as SalesReportData;

    return (
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="card">
            <div className="text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Sales</p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {formatCurrency(data.totalSales)}
              </p>
            </div>
          </div>
          <div className="card">
            <div className="text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400">Total Profit</p>
              <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                {formatCurrency(data.totalProfit)}
              </p>
            </div>
          </div>
          <div className="card">
            <div className="text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400">Avg Order Value</p>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                {formatCurrency(data.averageOrderValue)}
              </p>
            </div>
          </div>
          <div className="card">
            <div className="text-center">
              <p className="text-sm text-gray-600 dark:text-gray-400">Transactions</p>
              <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                {data.totalTransactions}
              </p>
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Top Products</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead>
                <tr>
                  <th className="table-header">Product</th>
                  <th className="table-header">Quantity Sold</th>
                  <th className="table-header">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {data.topProducts?.map((product, index) => (
                  <tr key={index}>
                    <td className="table-cell">{product.productName}</td>
                    <td className="table-cell">{product.quantity}</td>
                    <td className="table-cell">{formatCurrency(product.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderProfitLossReport = () => {
    if (!reportData || activeReport !== 'profit-loss') return null;
    const data = reportData as ProfitLossReport;

    return (
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
          Profit & Loss Statement
        </h3>
        <div className="space-y-4">
          <div className="flex justify-between items-center py-2 border-b border-gray-200 dark:border-gray-700">
            <span className="font-medium text-gray-900 dark:text-white">Revenue</span>
            <span className="font-bold text-green-600 dark:text-green-400">
              {formatCurrency(data.revenue)}
            </span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-200 dark:border-gray-700">
            <span className="font-medium text-gray-900 dark:text-white">Cost of Goods Sold</span>
            <span className="font-bold text-red-600 dark:text-red-400">
              -{formatCurrency(data.costOfGoodsSold)}
            </span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-200 dark:border-gray-700">
            <span className="font-medium text-gray-900 dark:text-white">Gross Profit</span>
            <span className="font-bold text-blue-600 dark:text-blue-400">
              {formatCurrency(data.grossProfit)}
            </span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-200 dark:border-gray-700">
            <span className="text-sm text-gray-600 dark:text-gray-400">Gross Margin</span>
            <span className="text-sm font-medium">{data.grossMarginPercentage.toFixed(2)}%</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-200 dark:border-gray-700">
            <span className="font-medium text-gray-900 dark:text-white">Operating Expenses</span>
            <span className="font-bold text-red-600 dark:text-red-400">
              -{formatCurrency(data.expenses)}
            </span>
          </div>
          <div className="flex justify-between items-center py-3 border-t-2 border-gray-300 dark:border-gray-600">
            <span className="text-lg font-bold text-gray-900 dark:text-white">Net Profit</span>
            <span
              className={`text-lg font-bold ${
                data.netProfit >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
              }`}
            >
              {formatCurrency(data.netProfit)}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600 dark:text-gray-400">Net Margin</span>
            <span className="text-sm font-medium">{data.netMarginPercentage.toFixed(2)}%</span>
          </div>
        </div>
      </div>
    );
  };

  const renderInventoryReport = () => {
    if (!reportData || activeReport !== 'inventory') return null;
    const products = reportData as Product[];

    return (
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Inventory Summary</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead>
              <tr>
                <th className="table-header">Product</th>
                <th className="table-header">SKU</th>
                <th className="table-header">Current Stock</th>
                <th className="table-header">Value</th>
                <th className="table-header">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {products.map((product) => (
                <tr key={product.id}>
                  <td className="table-cell">{product.name}</td>
                  <td className="table-cell font-mono">{product.sku}</td>
                  <td className="table-cell">
                    {product.currentStock} {product.unit}
                  </td>
                  <td className="table-cell">
                    {formatCurrency(product.currentStock * product.costPrice)}
                  </td>
                  <td className="table-cell">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        product.currentStock <= 0
                          ? 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400'
                          : product.currentStock <= product.minStockLevel
                          ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400'
                          : 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
                      }`}
                    >
                      {product.currentStock <= 0
                        ? 'Out of Stock'
                        : product.currentStock <= product.minStockLevel
                        ? 'Low Stock'
                        : 'In Stock'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderCustomerReport = () => {
    if (!reportData || activeReport !== 'customers') return null;
    const customers = reportData as Customer[];

    return (
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Customer Summary</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead>
              <tr>
                <th className="table-header">Customer</th>
                <th className="table-header">Contact</th>
                <th className="table-header">Credit Limit</th>
                <th className="table-header">Current Balance</th>
                <th className="table-header">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td className="table-cell">
                    <div>
                      <div className="font-medium">{customer.name}</div>
                      {'taxId' in customer && customer.taxId && (
                        <div className="text-sm text-gray-500">Tax ID: {customer.taxId}</div>
                      )}
                    </div>
                  </td>
                  <td className="table-cell">
                    <div className="text-sm">
                      {customer.phone && <div>{customer.phone}</div>}
                      {customer.email && <div>{customer.email}</div>}
                    </div>
                  </td>
                  <td className="table-cell">{formatCurrency(customer.creditLimit)}</td>
                  <td className="table-cell">
                    <span
                      className={
                        customer.currentBalance > 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-green-600 dark:text-green-400'
                      }
                    >
                      {formatCurrency(customer.currentBalance)}
                    </span>
                  </td>
                  <td className="table-cell">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        customer.isActive
                          ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400'
                          : 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400'
                      }`}
                    >
                      {customer.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderReportContent = () => {
    switch (activeReport) {
      case 'sales':
        return renderSalesReport();
      case 'profit-loss':
        return renderProfitLossReport();
      case 'inventory':
        return renderInventoryReport();
      case 'customers':
        return renderCustomerReport();
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports & Analytics</h1>
          <p className="text-gray-600 dark:text-gray-400">Generate comprehensive business reports</p>
        </div>
        {reportData && (
          <div className="flex items-center space-x-3">
            <button onClick={exportToCSV} className="btn-secondary flex items-center">
              <Download className="h-5 w-5 mr-2" />
              Export CSV
            </button>
            <button onClick={exportToPDF} className="btn-primary flex items-center">
              <FileText className="h-5 w-5 mr-2" />
              Export PDF
            </button>
          </div>
        )}
      </div>

      {/* Report Types */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {reportTypes.map((report) => {
          const Icon = report.icon;
          return (
            <button
              key={report.id}
              onClick={() => setActiveReport(report.id)}
              className={`card text-left transition-all hover:shadow-lg ${
                activeReport === report.id ? 'ring-2 ring-blue-500 bg-blue-50 dark:bg-blue-900/20' : ''
              }`}
            >
              <div className="flex items-center mb-3">
                <Icon
                  className={`h-6 w-6 mr-3 ${
                    activeReport === report.id ? 'text-blue-600 dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'
                  }`}
                />
                <h3 className="font-semibold text-gray-900 dark:text-white">{report.name}</h3>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">{report.description}</p>
            </button>
          );
        })}
      </div>

      {/* Date Range and Generate */}
      <div className="card">
        <div className="flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Date Range</label>
            <div className="flex items-center space-x-3">
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="date"
                  value={dateRange.startDate}
                  onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                  className="input-field pl-10"
                />
              </div>
              <span className="text-gray-500 dark:text-gray-400">to</span>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="date"
                  value={dateRange.endDate}
                  onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                  className="input-field pl-10"
                />
              </div>
            </div>
          </div>
          <button onClick={generateReport} disabled={isLoading} className="btn-primary flex items-center">
            {isLoading ? (
              <>
                <LoadingSpinner size="sm" className="mr-2" />
                Generating...
              </>
            ) : (
              <>
                <FileText className="h-5 w-5 mr-2" />
                Generate Report
              </>
            )}
          </button>
        </div>
      </div>

      {/* Report Content */}
      {reportData && <div className="fade-in">{renderReportContent()}</div>}

      {!reportData && !isLoading && (
        <div className="card text-center py-12">
          <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-500 dark:text-gray-400">
            Select a report type and date range, then click &quot;Generate Report&quot; to view data
          </p>
        </div>
      )}
    </div>
  );
}
