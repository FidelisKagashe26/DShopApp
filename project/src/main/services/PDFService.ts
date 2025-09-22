import { jsPDF } from 'jspdf';
import { Sale, Invoice, ShopProfile, Customer } from '../../shared/types';

// ---------- Report data shapes ----------
type SalesReportData = {
  totalSales: number;
  totalProfit: number;
  averageOrderValue: number;
  totalTransactions: number;
};

type ProfitLossReportData = {
  revenue: number;
  costOfGoods: number;
  operatingExpenses: number;
  netProfit: number;
};

type CustomerStatementReportData = {
  customerName: string;
  startDate: string; // ISO or display-ready
  endDate: string;   // ISO or display-ready
  openingBalance: number;
  currentBalance: number;
  totalInvoices?: number;
  totalPayments?: number;
};

// ---------- Type guards ----------
function isSalesReportData(v: unknown): v is SalesReportData {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.totalSales === 'number' &&
    typeof o.totalProfit === 'number' &&
    typeof o.averageOrderValue === 'number' &&
    typeof o.totalTransactions === 'number'
  );
}

function isProfitLossReportData(v: unknown): v is ProfitLossReportData {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.revenue === 'number' &&
    typeof o.costOfGoods === 'number' &&
    typeof o.operatingExpenses === 'number' &&
    typeof o.netProfit === 'number'
  );
}

function isCustomerStatementReportData(v: unknown): v is CustomerStatementReportData {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.customerName === 'string' &&
    typeof o.startDate === 'string' &&
    typeof o.endDate === 'string' &&
    typeof o.openingBalance === 'number' &&
    typeof o.currentBalance === 'number'
  );
}

export class PDFService {
  private getShopProfile(): ShopProfile {
    // This would normally fetch from database
    return {
      id: 1,
      name: 'Your Shop Name',
      address: '123 Business Street\nCity, State 12345',
      phone: '+1 (555) 123-4567',
      email: 'info@yourshop.com',
      taxId: 'TAX123456789',
      logoPath: '',
      receiptFooter: 'Thank you for your business!',
      currency: 'USD',
      timezone: 'UTC',
      createdAt: '',
      updatedAt: ''
    };
  }

  generateReceiptPdf(sale: Sale, customer?: Customer): string {
    const doc = new jsPDF({
      unit: 'mm',
      format: [80, 200] // Receipt size
    });

    const shop = this.getShopProfile();
    let yPos = 10;

    // Shop header
    doc.setFontSize(14);
    doc.text(shop.name, 40, yPos, { align: 'center' });
    yPos += 6;

    if (shop.address) {
      doc.setFontSize(8);
      const addressLines = shop.address.split('\n');
      addressLines.forEach(line => {
        doc.text(line, 40, yPos, { align: 'center' });
        yPos += 4;
      });
    }

    if (shop.phone) {
      doc.text(`Tel: ${shop.phone}`, 40, yPos, { align: 'center' });
      yPos += 4;
    }

    // Receipt details
    yPos += 5;
    doc.setFontSize(10);
    doc.text(`Receipt #: ${sale.id.substring(0, 8).toUpperCase()}`, 5, yPos);
    yPos += 4;
    doc.text(`Date: ${new Date(sale.saleDate).toLocaleString()}`, 5, yPos);
    yPos += 4;

    if (customer) {
      doc.text(`Customer: ${customer.name}`, 5, yPos);
      yPos += 4;
    }

    doc.text(`Cashier: User`, 5, yPos);
    yPos += 8;

    // Items
    doc.setFontSize(8);
    doc.text('ITEM', 5, yPos);
    doc.text('QTY', 45, yPos);
    doc.text('PRICE', 55, yPos);
    doc.text('TOTAL', 65, yPos);
    yPos += 4;
    doc.line(5, yPos, 75, yPos);
    yPos += 4;

    sale.items?.forEach(item => {
      const productName = item.product?.name || 'Unknown Product';
      const wrappedName = doc.splitTextToSize(productName, 35);

      doc.text(wrappedName, 5, yPos);
      doc.text(item.quantity.toString(), 45, yPos);
      doc.text(`$${item.unitPrice.toFixed(2)}`, 55, yPos);
      doc.text(`$${item.lineTotal.toFixed(2)}`, 65, yPos);

      yPos += wrappedName.length * 3 + 2;
    });

    // Totals
    yPos += 2;
    doc.line(5, yPos, 75, yPos);
    yPos += 4;

    doc.setFontSize(10);
    doc.text(`Subtotal: $${sale.subtotal.toFixed(2)}`, 45, yPos);
    yPos += 4;

    if (sale.discountAmount > 0) {
      doc.text(`Discount: -$${sale.discountAmount.toFixed(2)}`, 45, yPos);
      yPos += 4;
    }

    if (sale.taxAmount > 0) {
      doc.text(`Tax: $${sale.taxAmount.toFixed(2)}`, 45, yPos);
      yPos += 4;
    }

    doc.setFontSize(12);
    doc.text(`TOTAL: $${sale.totalAmount.toFixed(2)}`, 45, yPos);
    yPos += 6;

    // Payment details
    doc.setFontSize(10);
    doc.text(`Paid: $${sale.paidAmount.toFixed(2)}`, 45, yPos);
    yPos += 4;

    if (sale.changeAmount > 0) {
      doc.text(`Change: $${sale.changeAmount.toFixed(2)}`, 45, yPos);
      yPos += 4;
    }

    doc.text(`Method: ${sale.paymentMethod || 'Cash'}`, 45, yPos);
    yPos += 8;

    // Footer
    if (shop.receiptFooter) {
      doc.setFontSize(8);
      doc.text(shop.receiptFooter, 40, yPos, { align: 'center' });
    }

    const fileName = `/tmp/receipt-${sale.id}-${Date.now()}.pdf`;
    doc.save(fileName);
    return fileName;
  }

  generateInvoicePdf(invoice: Invoice, customer: Customer): string {
    const doc = new jsPDF();
    const shop = this.getShopProfile();

    // Header
    doc.setFontSize(20);
    doc.text('INVOICE', 105, 30, { align: 'center' });

    // Shop details (left side)
    doc.setFontSize(12);
    doc.text(shop.name, 20, 50);

    if (shop.address) {
      const addressLines = shop.address.split('\n');
      let yPos = 60;
      addressLines.forEach(line => {
        doc.setFontSize(10);
        doc.text(line, 20, yPos);
        yPos += 5;
      });
    }

    // Invoice details (right side)
    doc.setFontSize(10);
    doc.text(`Invoice #: ${invoice.invoiceNumber}`, 130, 50);
    doc.text(`Date: ${new Date(invoice.invoiceDate).toLocaleDateString()}`, 130, 60);

    if (invoice.dueDate) {
      doc.text(`Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}`, 130, 70);
    }

    // Customer details
    doc.setFontSize(12);
    doc.text('Bill To:', 20, 100);
    doc.setFontSize(10);
    doc.text(customer.name, 20, 110);

    if (customer.address) {
      const customerAddressLines = customer.address.split('\n');
      let yPos = 120;
      customerAddressLines.forEach(line => {
        doc.text(line, 20, yPos);
        yPos += 5;
      });
    }

    // Items table header
    let yPos = 150;
    doc.setFontSize(10);
    doc.text('Description', 20, yPos);
    doc.text('Qty', 120, yPos);
    doc.text('Price', 140, yPos);
    doc.text('Amount', 170, yPos);
    yPos += 5;
    doc.line(20, yPos, 190, yPos);
    yPos += 10;

    // (Populate items here if you add them later)

    // Totals
    yPos = 220;
    doc.text(`Subtotal: $${invoice.subtotal.toFixed(2)}`, 130, yPos);
    yPos += 10;
    doc.text(`Tax: $${invoice.taxAmount.toFixed(2)}`, 130, yPos);
    yPos += 10;
    doc.setFontSize(12);
    doc.text(`Total: $${invoice.totalAmount.toFixed(2)}`, 130, yPos);

    if (invoice.paidAmount > 0) {
      yPos += 10;
      doc.text(`Paid: $${invoice.paidAmount.toFixed(2)}`, 130, yPos);
      yPos += 10;
      doc.text(`Balance Due: $${invoice.balanceDue.toFixed(2)}`, 130, yPos);
    }

    const fileName = `/tmp/invoice-${invoice.invoiceNumber}-${Date.now()}.pdf`;
    doc.save(fileName);
    return fileName;
  }

  generateReportPdf(
    reportData: unknown,
    reportType: 'sales' | 'profit-loss' | 'customer-statement' | string
  ): string {
    const doc = new jsPDF();
    const shop = this.getShopProfile();

    // Header
    doc.setFontSize(16);
    doc.text(shop.name, 105, 20, { align: 'center' });
    doc.setFontSize(14);

    let title = '';
    switch (reportType) {
      case 'sales':
        title = 'Sales Report';
        break;
      case 'profit-loss':
        title = 'Profit & Loss Report';
        break;
      case 'customer-statement':
        title = 'Customer Statement';
        break;
      default:
        title = 'Business Report';
    }

    doc.text(title, 105, 35, { align: 'center' });

    let yPos = 50;
    doc.setFontSize(10);

    // Render content based on strong runtime type checks
    if (reportType === 'sales' && isSalesReportData(reportData)) {
      doc.text(`Total Sales: $${reportData.totalSales.toFixed(2)}`, 20, yPos);
      yPos += 10;
      doc.text(`Total Profit: $${reportData.totalProfit.toFixed(2)}`, 20, yPos);
      yPos += 10;
      doc.text(`Average Order Value: $${reportData.averageOrderValue.toFixed(2)}`, 20, yPos);
      yPos += 10;
      doc.text(`Total Transactions: ${reportData.totalTransactions}`, 20, yPos);
    } else if (reportType === 'profit-loss' && isProfitLossReportData(reportData)) {
      doc.text(`Revenue: $${reportData.revenue.toFixed(2)}`, 20, yPos);
      yPos += 10;
      doc.text(`COGS: $${reportData.costOfGoods.toFixed(2)}`, 20, yPos);
      yPos += 10;
      doc.text(`Operating Expenses: $${reportData.operatingExpenses.toFixed(2)}`, 20, yPos);
      yPos += 10;
      doc.text(`Net Profit: $${reportData.netProfit.toFixed(2)}`, 20, yPos);
    } else if (reportType === 'customer-statement' && isCustomerStatementReportData(reportData)) {
      doc.text(`Customer: ${reportData.customerName}`, 20, yPos);
      yPos += 10;
      doc.text(`Period: ${reportData.startDate} — ${reportData.endDate}`, 20, yPos);
      yPos += 10;
      doc.text(`Opening Balance: $${reportData.openingBalance.toFixed(2)}`, 20, yPos);
      yPos += 10;
      if (typeof reportData.totalInvoices === 'number') {
        doc.text(`Total Invoices: ${reportData.totalInvoices}`, 20, yPos);
        yPos += 10;
      }
      if (typeof reportData.totalPayments === 'number') {
        doc.text(`Total Payments: ${reportData.totalPayments}`, 20, yPos);
        yPos += 10;
      }
      doc.text(`Current Balance: $${reportData.currentBalance.toFixed(2)}`, 20, yPos);
    } else {
      // Fallback minimal output when the payload doesn't match expected shapes
      doc.text('No detailed data available for this report.', 20, yPos);
    }

    const fileName = `/tmp/${reportType}-report-${Date.now()}.pdf`;
    doc.save(fileName);
    return fileName;
  }
}
