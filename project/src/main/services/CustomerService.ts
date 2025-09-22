import { DatabaseService } from '../database/DatabaseService';
import { Customer, Payment } from '../../shared/types';

// shape returned from SQL (snake_case + computed fields)
type DbCustomerRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  tax_id: string | null;
  credit_limit: number | null;
  payment_terms: number | null;
  notes: string | null;
  is_active: number | null;
  created_at: string;
  updated_at: string;
  current_balance: number | null; // SELECT ... as current_balance
};

type BalanceRow = { balance: number };

type CustomerStatement = {
  customer: Customer | null;
  startDate: string;
  endDate: string;
  openingBalance: number;
  invoices: Array<Record<string, unknown>>;
  payments: Array<Record<string, unknown>>;
  currentBalance: number;
};

function mapRowToCustomer(row: DbCustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    email: row.email ?? '',
    phone: row.phone ?? '',
    address: row.address ?? '',
    taxId: row.tax_id ?? '',
    creditLimit: row.credit_limit ?? 0,
    paymentTerms: row.payment_terms ?? 30,
    notes: row.notes ?? '',
    isActive: (row.is_active ?? 1) === 1,
    currentBalance: row.current_balance ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class CustomerService {
  constructor(private db: DatabaseService) {}

  async getAllCustomers(): Promise<Customer[]> {
    const sql = `
      SELECT c.*,
             COALESCE(SUM(i.balance_due), 0) AS current_balance
      FROM customers c
      LEFT JOIN invoices i
        ON c.id = i.customer_id
       AND i.status != 'cancelled'
      WHERE c.is_active = 1
      GROUP BY c.id
      ORDER BY c.name
    `;

    const rows = this.db.query(sql) as unknown as DbCustomerRow[];
    return rows.map(mapRowToCustomer);
  }

  async getCustomerById(customerId: string): Promise<Customer | null> {
    const sql = `
      SELECT c.*,
             COALESCE(SUM(i.balance_due), 0) AS current_balance
      FROM customers c
      LEFT JOIN invoices i
        ON c.id = i.customer_id
       AND i.status != 'cancelled'
      WHERE c.id = ?
      GROUP BY c.id
    `;

    const row = this.db.get(sql, [customerId]) as unknown as DbCustomerRow | undefined;
    return row ? mapRowToCustomer(row) : null;
  }

  async createCustomer(customerData: Partial<Customer>): Promise<Customer> {
    const customerId = this.db.generateId();
    const now = this.db.getCurrentTimestamp();

    const sql = `
      INSERT INTO customers (
        id, name, email, phone, address, tax_id, credit_limit,
        payment_terms, notes, created_at, updated_at, is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `;

    this.db.run(sql, [
      customerId,
      customerData.name,
      customerData.email ?? null,
      customerData.phone ?? null,
      customerData.address ?? null,
      customerData.taxId ?? null,
      customerData.creditLimit ?? 0,
      customerData.paymentTerms ?? 30,
      customerData.notes ?? null,
      now,
      now,
    ]);

    const created = await this.getCustomerById(customerId);
    // created should exist immediately after insert
    if (!created) throw new Error('Failed to create customer');
    return created;
  }

  async updateCustomer(customerId: string, customerData: Partial<Customer>): Promise<Customer> {
    const now = this.db.getCurrentTimestamp();

    const sql = `
      UPDATE customers SET
        name = ?, email = ?, phone = ?, address = ?, tax_id = ?,
        credit_limit = ?, payment_terms = ?, notes = ?, updated_at = ?
      WHERE id = ?
    `;

    this.db.run(sql, [
      customerData.name,
      customerData.email ?? null,
      customerData.phone ?? null,
      customerData.address ?? null,
      customerData.taxId ?? null,
      customerData.creditLimit ?? 0,
      customerData.paymentTerms ?? 30,
      customerData.notes ?? null,
      now,
      customerId,
    ]);

    const updated = await this.getCustomerById(customerId);
    if (!updated) throw new Error('Customer not found after update');
    return updated;
  }

  async deleteCustomer(customerId: string): Promise<boolean> {
    // Check if customer has any invoices or sales
    const hasTransactions = this.db.get(
      `
      SELECT 1 FROM sales WHERE customer_id = ?
      UNION
      SELECT 1 FROM invoices WHERE customer_id = ?
      `,
      [customerId, customerId]
    ) as unknown as { 1: number } | undefined;

    if (hasTransactions) {
      // Soft delete - mark as inactive
      this.db.run('UPDATE customers SET is_active = 0 WHERE id = ?', [customerId]);
    } else {
      // Hard delete - no transaction history
      this.db.run('DELETE FROM customers WHERE id = ?', [customerId]);
    }

    return true;
  }

  async getCustomerBalance(customerId: string): Promise<number> {
    const result = this.db.get(
      `
      SELECT COALESCE(SUM(balance_due), 0) AS balance
      FROM invoices
      WHERE customer_id = ? AND status != 'cancelled'
      `,
      [customerId]
    ) as unknown as BalanceRow | undefined;

    return result?.balance ?? 0;
  }

  /**
   * Inserts a payment and updates the invoice (if provided) atomically.
   */
  async recordPayment(paymentData: {
    customerId: string;
    amount: number;
    paymentMethod: string;
    userId: string;
    invoiceId?: string;
    paymentDate?: string;
    referenceNumber?: string;
    notes?: string;
  }): Promise<Payment> {
    const paymentId = this.db.generateId();
    const now = this.db.getCurrentTimestamp();

    let createdPayment: Payment | null = null;

    this.db.transaction(() => {
      // Insert payment
      this.db.run(
        `
        INSERT INTO payments (
          id, customer_id, invoice_id, payment_date, amount,
          payment_method, reference_number, notes, user_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          paymentId,
          paymentData.customerId,
          paymentData.invoiceId ?? null,
          paymentData.paymentDate ?? now,
          paymentData.amount,
          paymentData.paymentMethod,
          paymentData.referenceNumber ?? null,
          paymentData.notes ?? null,
          paymentData.userId,
        ]
      );

      // Update invoice totals if this payment is for a specific invoice
      if (paymentData.invoiceId) {
        const invoice = this.db.get('SELECT * FROM invoices WHERE id = ?', [
          paymentData.invoiceId,
        ]) as unknown as
          | {
              id: string;
              total_amount: number;
              paid_amount: number;
              balance_due: number;
              status: string;
            }
          | undefined;

        if (invoice) {
          const newPaidAmount = (invoice.paid_amount ?? 0) + paymentData.amount;
          const newBalanceDue = (invoice.total_amount ?? 0) - newPaidAmount;
          const newStatus = newBalanceDue <= 0 ? 'paid' : invoice.status;

          this.db.run(
            `
            UPDATE invoices SET
              paid_amount = ?, balance_due = ?, status = ?, updated_at = ?
            WHERE id = ?
            `,
            [newPaidAmount, newBalanceDue, newStatus, now, paymentData.invoiceId]
          );
        }
      }

      // Read back the created payment
      const p = this.db.get('SELECT * FROM payments WHERE id = ?', [paymentId]) as unknown as Payment;
      createdPayment = p;
    });

    if (!createdPayment) throw new Error('Failed to record payment');
    return createdPayment;
  }

  async getCustomerStatement(
    customerId: string,
    startDate: string,
    endDate: string
  ): Promise<CustomerStatement> {
    const customer = await this.getCustomerById(customerId);

    const invoices = this.db.query(
      `
      SELECT * FROM invoices
      WHERE customer_id = ? AND invoice_date BETWEEN ? AND ?
      ORDER BY invoice_date
      `,
      [customerId, startDate, endDate]
    ) as unknown as Array<Record<string, unknown>>;

    const payments = this.db.query(
      `
      SELECT * FROM payments
      WHERE customer_id = ? AND payment_date BETWEEN ? AND ?
      ORDER BY payment_date
      `,
      [customerId, startDate, endDate]
    ) as unknown as Array<Record<string, unknown>>;

    const opening = this.db.get(
      `
      SELECT COALESCE(SUM(total_amount - paid_amount), 0) AS balance
      FROM invoices
      WHERE customer_id = ? AND invoice_date < ? AND status != 'cancelled'
      `,
      [customerId, startDate]
    ) as unknown as BalanceRow | undefined;

    return {
      customer,
      startDate,
      endDate,
      openingBalance: opening?.balance ?? 0,
      invoices,
      payments,
      currentBalance: await this.getCustomerBalance(customerId),
    };
  }
}
