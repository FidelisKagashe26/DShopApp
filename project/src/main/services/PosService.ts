import { DatabaseService } from '../database/DatabaseService';
import { Product, Sale, SaleItem, CartItem } from '../../shared/types';

// ---------- DB row shapes ----------
type DbProductRow = {
  id: string;
  name: string;
  description: string | null;
  sku: string;
  barcode: string | null;
  category_id: string | null;
  supplier_id: string | null;
  cost_price: number;
  selling_price: number;
  tax_rate: number;
  current_stock: number;
  min_stock_level: number;
  max_stock_level: number;
  unit: string;
  image_path: string | null;
  notes: string | null;
  is_active?: number | null;
  created_at: string;
  updated_at: string;
};

type DbSaleRow = {
  id: string;
  customer_id: string | null;
  user_id: string;
  status: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  paid_amount: number;
  change_amount: number;
  payment_method: string | null;
  notes: string | null;
  sale_date?: string;    // if your schema has it
  created_at?: string;   // fallback if sale_date not present
  updated_at?: string;
};

type DbSaleItemRow = {
  id: string;
  sale_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
  // we join product name, but we won't attach a partial Product to avoid type issues
  product_name?: string | null;
};

// ---------- mappers ----------
function mapRowToProduct(row: DbProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    sku: row.sku,
    barcode: row.barcode ?? '',
    categoryId: row.category_id ?? undefined,
    supplierId: row.supplier_id ?? undefined,
    costPrice: row.cost_price,
    sellingPrice: row.selling_price,
    taxRate: row.tax_rate,
    currentStock: row.current_stock,
    minStockLevel: row.min_stock_level,
    maxStockLevel: row.max_stock_level,
    unit: row.unit,
    imagePath: row.image_path ?? undefined,
    notes: row.notes ?? '',
    isActive: (row.is_active ?? 1) === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRowToSaleItem(row: DbSaleItemRow): SaleItem {
  return {
    id: row.id,
    saleId: row.sale_id,
    productId: row.product_id,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    discountAmount: row.discount_amount,
    taxRate: row.tax_rate,
    taxAmount: row.tax_amount,
    lineTotal: row.line_total,
    // product?: omit to avoid forcing full Product shape
  } as SaleItem;
}

function mapRowToSale(row: DbSaleRow, items: SaleItem[]): Sale {
  // prefer sale_date; fall back to created_at
  const saleDate = row.sale_date ?? row.created_at ?? new Date().toISOString();
  return {
    id: row.id,
    customerId: row.customer_id ?? undefined,
    userId: row.user_id,
    status: row.status as Sale['status'],
    subtotal: row.subtotal,
    taxAmount: row.tax_amount,
    discountAmount: row.discount_amount,
    totalAmount: row.total_amount,
    paidAmount: row.paid_amount,
    changeAmount: row.change_amount,
    paymentMethod: row.payment_method ?? 'Cash',
    notes: row.notes ?? '',
    saleDate,
    items,
  } as Sale;
}

export class PosService {
  private cart: CartItem[] = [];

  constructor(private db: DatabaseService) {}

  async searchProducts(searchTerm: string): Promise<Product[]> {
    const sql = `
      SELECT p.*
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
        AND (p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)
      ORDER BY p.name
      LIMIT 50
    `;
    const term = `%${searchTerm}%`;
    const rows = this.db.query(sql, [term, term, term]) as unknown as DbProductRow[];
    return rows.map(mapRowToProduct);
  }

  async addToCart(productId: string, quantity: number): Promise<CartItem[]> {
    const product = await this.getProductById(productId);
    if (!product) {
      throw new Error('Product not found');
    }

    if (product.currentStock < quantity) {
      throw new Error('Insufficient stock');
    }

    const idx = this.cart.findIndex((i) => i.product.id === productId);

    if (idx >= 0) {
      this.cart[idx].quantity += quantity;
      this.cart[idx].lineTotal = this.cart[idx].quantity * this.cart[idx].unitPrice;
    } else {
      this.cart.push({
        product,
        quantity,
        unitPrice: product.sellingPrice,
        discountAmount: 0,
        lineTotal: quantity * product.sellingPrice,
      });
    }

    return this.cart;
  }

  async removeFromCart(productId: string): Promise<CartItem[]> {
    this.cart = this.cart.filter((i) => i.product.id !== productId);
    return this.cart;
  }

  async clearCart(): Promise<void> {
    this.cart = [];
  }

  async getCart(): Promise<CartItem[]> {
    return this.cart;
  }

  async processSale(saleData: {
    customerId?: string;
    userId: string;
    paymentMethod: string;
    paidAmount: number;
    discountAmount?: number;
    notes?: string;
  }): Promise<Sale> {
    if (this.cart.length === 0) {
      throw new Error('Cart is empty');
    }

    const saleId = this.db.generateId();
    const subtotal = this.cart.reduce((sum, i) => sum + i.lineTotal, 0);
    const discountAmount = saleData.discountAmount ?? 0;
    const taxAmount = this.cart.reduce((sum, i) => sum + (i.lineTotal * i.product.taxRate) / 100, 0);
    const totalAmount = subtotal + taxAmount - discountAmount;
    const changeAmount = Math.max(0, saleData.paidAmount - totalAmount);

    // Run everything atomically
    this.db.transaction(() => {
      // Insert sale
      this.db.run(
        `
        INSERT INTO sales (
          id, customer_id, user_id, status, subtotal, tax_amount,
          discount_amount, total_amount, paid_amount, change_amount,
          payment_method, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          saleId,
          saleData.customerId ?? null,
          saleData.userId,
          'completed',
          subtotal,
          taxAmount,
          discountAmount,
          totalAmount,
          saleData.paidAmount,
          changeAmount,
          saleData.paymentMethod,
          saleData.notes ?? null,
        ]
      );

      // Insert items + update stock + stock transactions
      for (const item of this.cart) {
        const itemId = this.db.generateId();
        const itemTaxAmount = (item.lineTotal * item.product.taxRate) / 100;

        this.db.run(
          `
          INSERT INTO sale_items (
            id, sale_id, product_id, quantity, unit_price,
            discount_amount, tax_rate, tax_amount, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            itemId,
            saleId,
            item.product.id,
            item.quantity,
            item.unitPrice,
            item.discountAmount ?? 0,
            item.product.taxRate,
            itemTaxAmount,
            item.lineTotal,
          ]
        );

        this.db.run(
          'UPDATE products SET current_stock = current_stock - ? WHERE id = ?',
          [item.quantity, item.product.id]
        );

        this.db.run(
          `
          INSERT INTO stock_transactions (
            id, product_id, transaction_type, quantity, unit_cost,
            reference_id, reference_type, user_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            this.db.generateId(),
            item.product.id,
            'out',
            item.quantity,
            item.product.costPrice,
            saleId,
            'sale',
            saleData.userId,
          ]
        );
      }
    });

    // Clear cart and return fully materialized sale
    this.cart = [];

    const sale = this.getSaleById(saleId);
    if (!sale) {
      throw new Error('Failed to retrieve sale after processing');
    }
    return sale;
  }

  // ---------- helpers ----------
  private async getProductById(productId: string): Promise<Product | null> {
    const row = this.db.get('SELECT * FROM products WHERE id = ? AND is_active = 1', [
      productId,
    ]) as unknown as DbProductRow | undefined;
    return row ? mapRowToProduct(row) : null;
  }

  private getSaleById(saleId: string): Sale | null {
    const saleRow = this.db.get('SELECT * FROM sales WHERE id = ?', [
      saleId,
    ]) as unknown as DbSaleRow | undefined;
    if (!saleRow) return null;

    const itemRows = this.db.query(
      `
      SELECT si.*, p.name AS product_name
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      WHERE si.sale_id = ?
      `,
      [saleId]
    ) as unknown as DbSaleItemRow[];

    const items = itemRows.map(mapRowToSaleItem);
    return mapRowToSale(saleRow, items);
  }
}
