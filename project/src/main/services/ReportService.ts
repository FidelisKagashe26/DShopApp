import { DatabaseService } from '../database/DatabaseService';
import { ReportParams, SalesReportData, ProfitLossReport } from '../../shared/types';
import { PDFService } from './PDFService';
import { writeFileSync } from 'fs';

// ---- DB row helpers ----
type TotalsRow = {
  total_transactions: number | null;
  total_sales: number | null;
  total_cost: number | null;
  average_order_value: number | null;
};

type TopProductRow = {
  product_name: string;
  quantity: number | null;
  revenue: number | null;
};

type CategoryAggRow = {
  category_name: string | null;
  sales: number | null;
  cost: number | null;
};

type DailySalesRow = {
  date: string; // DATE()
  sales: number | null;
  cost: number | null;
};

type InvoiceRow = {
  id: string;
  invoice_number: string;
  invoice_date: string;
  total_amount: number;
  balance_due: number;
  customer_id: string;
};

type PaymentRow = {
  id: string;
  customer_id: string;
  invoice_id: string | null;
  payment_date: string;
  amount: number;
  payment_method: string;
  reference_number: string | null;
};

// Local shape for the customer statement payload
interface CustomerStatementData {
  customer: { id: string; name: string; address?: string | null; [k: string]: unknown };
  startDate: string;
  endDate: string;
  openingBalance: number;
  closingBalance: number;
  invoices: InvoiceRow[];
  payments: PaymentRow[];
}

export class ReportService {
  private pdfService: PDFService;

  constructor(private db: DatabaseService) {
    this.pdfService = new PDFService();
  }

  async generateSalesReport(params: ReportParams): Promise<SalesReportData> {
    const { startDate, endDate, customerId, categoryId } = params;

    let whereClause =
      'WHERE s.sale_date BETWEEN ? AND ? AND s.status = "completed"';
    const queryParams: string[] = [startDate, endDate];

    if (customerId) {
      whereClause += ' AND s.customer_id = ?';
      queryParams.push(customerId);
    }
    if (categoryId) {
      whereClause += ' AND p.category_id = ?';
      queryParams.push(categoryId);
    }

    const totals = this.db.get(
      `
      SELECT 
        COUNT(DISTINCT s.id)            AS total_transactions,
        SUM(s.total_amount)             AS total_sales,
        SUM(si.quantity * p.cost_price) AS total_cost,
        AVG(s.total_amount)             AS average_order_value
      FROM sales s
      JOIN sale_items si ON s.id = si.sale_id
      JOIN products p   ON si.product_id = p.id
      ${whereClause}
    `,
      queryParams
    ) as unknown as TotalsRow | undefined;

    const totalSales = Number(totals?.total_sales ?? 0);
    const totalCost = Number(totals?.total_cost ?? 0);
    const totalTransactions = Number(totals?.total_transactions ?? 0);
    const averageOrderValue = Number(totals?.average_order_value ?? 0);
    const totalProfit = totalSales - totalCost;

    const topProductsRows = this.db.query(
      `
      SELECT 
        p.name AS product_name,
        SUM(si.quantity) AS quantity,
        SUM(si.line_total) AS revenue
      FROM sales s
      JOIN sale_items si ON s.id = si.sale_id
      JOIN products p ON si.product_id = p.id
      ${whereClause}
      GROUP BY p.id, p.name
      ORDER BY revenue DESC
      LIMIT 10
    `,
      queryParams
    ) as unknown as TopProductRow[];

    const topProducts = topProductsRows.map((r) => ({
      productName: r.product_name,
      quantity: Number(r.quantity ?? 0),
      revenue: Number(r.revenue ?? 0),
    }));

    const salesByCategoryRows = this.db.query(
      `
      SELECT 
        COALESCE(c.name, 'Uncategorized') AS category_name,
        SUM(si.line_total)                AS sales,
        SUM(si.quantity * p.cost_price)   AS cost
      FROM sales s
      JOIN sale_items si ON s.id = si.sale_id
      JOIN products p ON si.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      GROUP BY c.id, c.name
      ORDER BY sales DESC
    `,
      queryParams
    ) as unknown as CategoryAggRow[];

    const salesByCategory = salesByCategoryRows.map((r) => {
      const sales = Number(r.sales ?? 0);
      const cost = Number(r.cost ?? 0);
      return {
        categoryName: r.category_name ?? 'Uncategorized',
        sales,
        cost,
        profit: sales - cost,
      };
    });

    const dailyRows = this.db.query(
      `
      SELECT 
        DATE(s.sale_date)               AS date,
        SUM(s.total_amount)             AS sales,
        SUM(si.quantity * p.cost_price) AS cost
      FROM sales s
      JOIN sale_items si ON s.id = si.sale_id
      JOIN products p ON si.product_id = p.id
      ${whereClause}
      GROUP BY DATE(s.sale_date)
      ORDER BY date
    `,
      queryParams
    ) as unknown as DailySalesRow[];

    const dailySales = dailyRows.map((r) => {
      const sales = Number(r.sales ?? 0);
      const cost = Number(r.cost ?? 0);
      return {
        date: r.date,
        sales,
        profit: sales - cost,
      };
    });

    return {
      totalSales,
      totalProfit,
      averageOrderValue,
      totalTransactions,
      topProducts,
      salesByCategory,
      dailySales,
    };
  }

  async generateProfitLossReport(params: ReportParams): Promise<ProfitLossReport> {
    const { startDate, endDate } = params;

    const revenue = Number(
      this.db.get(
        `
        SELECT SUM(total_amount) AS revenue
        FROM sales 
        WHERE sale_date BETWEEN ? AND ? AND status = 'completed'
      `,
        [startDate, endDate]
      )?.revenue ?? 0
    );

    const costOfGoodsSold = Number(
      this.db.get(
        `
        SELECT SUM(si.quantity * p.cost_price) AS cogs
        FROM sales s
        JOIN sale_items si ON s.id = si.sale_id
        JOIN products p    ON si.product_id = p.id
        WHERE s.sale_date BETWEEN ? AND ? AND s.status = 'completed'
      `,
        [startDate, endDate]
      )?.cogs ?? 0
    );

    const grossProfit = revenue - costOfGoodsSold;
    const grossMarginPercentage = revenue > 0 ? (grossProfit / revenue) * 100 : 0;

    const expenses = 0;
    const netProfit = grossProfit - expenses;
    const netMarginPercentage = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    return {
      revenue,
      costOfGoodsSold,
      grossProfit,
      grossMarginPercentage,
      expenses,
      netProfit,
      netMarginPercentage,
    };
  }

async generateCustomerStatement(
  customerId: string,
  params: ReportParams
): Promise<CustomerStatementData> {
  // Select only the fields we need and cast to a typed shape
  const customerRow = this.db.get(
    'SELECT id, name, address FROM customers WHERE id = ?',
    [customerId]
  ) as unknown as { id: string; name: string; address: string | null } | undefined;

  if (!customerRow) {
    throw new Error('Customer not found');
  }

  // Coerce to the exact type required by CustomerStatementData
  const customer: CustomerStatementData['customer'] = {
    id: customerRow.id,
    name: customerRow.name,
    address: customerRow.address,
  };

  const invoices = this.db.query(
    `
      SELECT * FROM invoices 
      WHERE customer_id = ? AND invoice_date BETWEEN ? AND ?
      ORDER BY invoice_date
    `,
    [customerId, params.startDate, params.endDate]
  ) as unknown as InvoiceRow[];

  const payments = this.db.query(
    `
      SELECT * FROM payments 
      WHERE customer_id = ? AND payment_date BETWEEN ? AND ?
      ORDER BY payment_date
    `,
    [customerId, params.startDate, params.endDate]
  ) as unknown as PaymentRow[];

  const openingBalance = Number(
    this.db.get(
      `
        SELECT COALESCE(SUM(balance_due), 0) AS balance
        FROM invoices 
        WHERE customer_id = ? AND invoice_date < ?
      `,
      [customerId, params.startDate]
    )?.balance ?? 0
  );

  const closingBalance = Number(
    this.db.get(
      `
        SELECT COALESCE(SUM(balance_due), 0) AS balance
        FROM invoices 
        WHERE customer_id = ? AND invoice_date <= ?
      `,
      [customerId, params.endDate]
    )?.balance ?? 0
  );

  return {
    customer,
    startDate: params.startDate,
    endDate: params.endDate,
    openingBalance,
    closingBalance,
    invoices,
    payments,
  };
}

  async exportToPdf(
    reportData: SalesReportData | ProfitLossReport | CustomerStatementData,
    reportType: 'sales' | 'profit-loss' | 'customer-statement'
  ): Promise<string> {
    return this.pdfService.generateReportPdf(reportData, reportType);
  }

  async exportToCsv(
    reportData: SalesReportData | ProfitLossReport | CustomerStatementData,
    reportType: 'sales' | 'profit-loss' | 'customer-statement'
  ): Promise<string> {
    try {
      let csvContent = '';

      switch (reportType) {
        case 'sales':
          csvContent = this.generateSalesReportCsv(reportData as SalesReportData);
          break;
        case 'profit-loss':
          csvContent = this.generateProfitLossCsv(reportData as ProfitLossReport);
          break;
        case 'customer-statement':
          csvContent = this.generateCustomerStatementCsv(reportData as CustomerStatementData);
          break;
        default:
          throw new Error('Unknown report type');
      }

      const filePath = `/tmp/${reportType}-report-${Date.now()}.csv`;
      writeFileSync(filePath, csvContent);
      return filePath;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      throw new Error(`CSV export failed: ${msg}`);
    }
  }

  private generateSalesReportCsv(data: SalesReportData): string {
    const headers = ['Metric', 'Value'];
    const rows: string[][] = [
      ['Total Sales', data.totalSales.toString()],
      ['Total Profit', data.totalProfit.toString()],
      ['Average Order Value', data.averageOrderValue.toString()],
      ['Total Transactions', data.totalTransactions.toString()],
      ['', ''],
      ['Top Products', ''],
      ['Product Name', 'Quantity', 'Revenue'],
      ...data.topProducts.map((p) => [
        p.productName,
        p.quantity.toString(),
        p.revenue.toString(),
      ]),
    ];

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  private generateProfitLossCsv(data: ProfitLossReport): string {
    const rows: string[][] = [
      ['Revenue', data.revenue.toString()],
      ['Cost of Goods Sold', data.costOfGoodsSold.toString()],
      ['Gross Profit', data.grossProfit.toString()],
      ['Gross Margin %', data.grossMarginPercentage.toFixed(2)],
      ['Expenses', data.expenses.toString()],
      ['Net Profit', data.netProfit.toString()],
      ['Net Margin %', data.netMarginPercentage.toFixed(2)],
    ];
    return rows.map((r) => r.join(',')).join('\n');
  }

  private generateCustomerStatementCsv(data: CustomerStatementData): string {
    const headers = ['Date', 'Type', 'Reference', 'Amount', 'Balance'];
    const rows: string[][] = [];

    for (const inv of data.invoices) {
      rows.push([
        inv.invoice_date,
        'Invoice',
        inv.invoice_number,
        inv.total_amount.toString(),
        inv.balance_due.toString(),
      ]);
    }

    for (const pay of data.payments) {
      rows.push([
        pay.payment_date,
        'Payment',
        pay.reference_number ?? '',
        (-pay.amount).toString(),
        '',
      ]);
    }

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }
}
