import { DatabaseService } from '../database/DatabaseService';
import { Product } from '../../shared/types';
import { readFileSync, writeFileSync } from 'fs';

/** Shape returned by SQL queries (snake_case + optional joined fields). */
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
  category_name?: string | null;
  supplier_name?: string | null;
};

type ExportRow = {
  name: string;
  sku: string;
  barcode: string | null;
  category_name: string | null;
  cost_price: number;
  selling_price: number;
  current_stock: number;
  min_stock_level: number;
  unit: string;
};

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

export class InventoryService {
  constructor(private db: DatabaseService) {}

  async getAllProducts(): Promise<Product[]> {
    const sql = `
      SELECT p.*, c.name AS category_name, s.name AS supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.is_active = 1
      ORDER BY p.name
    `;
    const rows = this.db.query(sql) as unknown as DbProductRow[];
    return rows.map(mapRowToProduct);
  }

  async getProductById(productId: string): Promise<Product | null> {
    const sql = `
      SELECT p.*, c.name AS category_name, s.name AS supplier_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN suppliers s ON p.supplier_id = s.id
      WHERE p.id = ?
    `;
    const row = this.db.get(sql, [productId]) as unknown as DbProductRow | undefined;
    return row ? mapRowToProduct(row) : null;
  }

  async createProduct(productData: Partial<Product>): Promise<Product> {
    const productId = this.db.generateId();
    const now = this.db.getCurrentTimestamp();
    const sku = productData.sku || this.generateSku(productData.name!);

    const sql = `
      INSERT INTO products (
        id, name, description, sku, barcode, category_id, supplier_id,
        cost_price, selling_price, tax_rate, current_stock, min_stock_level,
        max_stock_level, unit, image_path, notes, created_at, updated_at, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `;

    this.db.run(sql, [
      productId,
      productData.name,
      productData.description ?? null,
      sku,
      productData.barcode ?? null,
      productData.categoryId ?? null,
      productData.supplierId ?? null,
      productData.costPrice ?? 0,
      productData.sellingPrice ?? 0,
      productData.taxRate ?? 0,
      productData.currentStock ?? 0,
      productData.minStockLevel ?? 0,
      productData.maxStockLevel ?? 0,
      productData.unit ?? 'pcs',
      productData.imagePath ?? null,
      productData.notes ?? null,
      now,
      now,
    ]);

    // Initial stock transaction (if provided)
    if ((productData.currentStock ?? 0) > 0) {
      this.recordStockTransaction(
        productId,
        'in',
        productData.currentStock!,
        productData.costPrice ?? 0,
        null,
        'initial_stock',
        'Initial stock entry'
      );
    }

    const created = await this.getProductById(productId);
    if (!created) throw new Error('Failed to create product');
    return created;
  }

  async updateProduct(productId: string, productData: Partial<Product>): Promise<Product> {
    const now = this.db.getCurrentTimestamp();

    const sql = `
      UPDATE products SET
        name = ?, description = ?, sku = ?, barcode = ?, category_id = ?,
        supplier_id = ?, cost_price = ?, selling_price = ?, tax_rate = ?,
        min_stock_level = ?, max_stock_level = ?, unit = ?, image_path = ?,
        notes = ?, updated_at = ?
      WHERE id = ?
    `;

    this.db.run(sql, [
      productData.name,
      productData.description ?? null,
      productData.sku,
      productData.barcode ?? null,
      productData.categoryId ?? null,
      productData.supplierId ?? null,
      productData.costPrice ?? 0,
      productData.sellingPrice ?? 0,
      productData.taxRate ?? 0,
      productData.minStockLevel ?? 0,
      productData.maxStockLevel ?? 0,
      productData.unit ?? 'pcs',
      productData.imagePath ?? null,
      productData.notes ?? null,
      now,
      productId,
    ]);

    const updated = await this.getProductById(productId);
    if (!updated) throw new Error('Product not found after update');
    return updated;
  }

  async deleteProduct(productId: string): Promise<boolean> {
    const hasTransactions = this.db.get(
      `
      SELECT 1 AS found FROM sale_items WHERE product_id = ?
      UNION
      SELECT 1 AS found FROM purchase_order_items WHERE product_id = ?
      `,
      [productId, productId]
    ) as unknown as { found: 1 } | undefined;

    if (hasTransactions) {
      this.db.run('UPDATE products SET is_active = 0 WHERE id = ?', [productId]);
    } else {
      this.db.run('DELETE FROM stock_transactions WHERE product_id = ?', [productId]);
      this.db.run('DELETE FROM products WHERE id = ?', [productId]);
    }

    return true;
  }

  async adjustStock(
    productId: string,
    adjustment: { quantity: number; reason: string; userId: string }
  ): Promise<boolean> {
    this.db.transaction(() => {
      const product = this.db.get('SELECT * FROM products WHERE id = ?', [
        productId,
      ]) as unknown as { current_stock: number; cost_price: number } | undefined;

      if (!product) {
        throw new Error('Product not found');
      }

      const newStock = product.current_stock + adjustment.quantity;
      if (newStock < 0) {
        throw new Error('Insufficient stock for adjustment');
      }

      this.db.run('UPDATE products SET current_stock = ? WHERE id = ?', [
        newStock,
        productId,
      ]);

      this.recordStockTransaction(
        productId,
        adjustment.quantity > 0 ? 'in' : 'out',
        Math.abs(adjustment.quantity),
        product.cost_price,
        null,
        'adjustment',
        adjustment.reason,
        adjustment.userId
      );
    });

    return true;
  }

  async getLowStockProducts(): Promise<Product[]> {
    const sql = `
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1 AND p.current_stock <= p.min_stock_level
      ORDER BY (p.current_stock / NULLIF(p.min_stock_level, 0)) ASC
    `;
    const rows = this.db.query(sql) as unknown as DbProductRow[];
    return rows.map(mapRowToProduct);
  }

  async importFromCsv(filePath: string): Promise<{ imported: number; errors: string[] }> {
    try {
      const csvContent = readFileSync(filePath, 'utf-8');
      const lines = csvContent.split('\n').filter((line) => line.trim());
      if (lines.length <= 1) return { imported: 0, errors: ['CSV is empty'] };

      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());

      let imported = 0;
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        try {
          const values = lines[i].split(',').map((v) => v.trim());
          const product: Partial<Product> = {};

          headers.forEach((header, index) => {
            const value = values[index] ?? '';
            switch (header) {
              case 'name':
                product.name = value;
                break;
              case 'sku':
                product.sku = value;
                break;
              case 'barcode':
                product.barcode = value;
                break;
              case 'category':
              case 'category_id':
                product.categoryId = value || undefined;
                break;
              case 'cost_price':
                product.costPrice = parseFloat(value) || 0;
                break;
              case 'selling_price':
                product.sellingPrice = parseFloat(value) || 0;
                break;
              case 'stock':
              case 'current_stock':
                product.currentStock = parseInt(value, 10) || 0;
                break;
              case 'min_stock':
              case 'min_stock_level':
                product.minStockLevel = parseInt(value, 10) || 0;
                break;
              case 'unit':
                product.unit = value || 'pcs';
                break;
              default:
                break;
            }
          });

          if (product.name) {
            await this.createProduct(product);
            imported++;
          } else {
            errors.push(`Line ${i + 1}: Missing product name`);
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          errors.push(`Line ${i + 1}: ${message}`);
        }
      }

      return { imported, errors };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return { imported: 0, errors: [message] };
    }
  }

  async exportToCsv(filePath: string): Promise<boolean> {
    try {
      // Query exactly the fields we need for export, typed.
      const rows = this.db.query(
        `
        SELECT
          p.name,
          p.sku,
          p.barcode,
          c.name AS category_name,
          p.cost_price,
          p.selling_price,
          p.current_stock,
          p.min_stock_level,
          p.unit
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.is_active = 1
        ORDER BY p.name
        `
      ) as unknown as ExportRow[];

      const headers = [
        'Name',
        'SKU',
        'Barcode',
        'Category',
        'Cost Price',
        'Selling Price',
        'Current Stock',
        'Min Stock',
        'Unit',
      ];

      const csvContent = [
        headers.join(','),
        ...rows.map((r) =>
          [
            r.name,
            r.sku,
            r.barcode ?? '',
            r.category_name ?? '',
            r.cost_price,
            r.selling_price,
            r.current_stock,
            r.min_stock_level,
            r.unit,
          ]
            .map((value) => `"${String(value).replace(/"/g, '""')}"`)
            .join(',')
        ),
      ].join('\n');

      writeFileSync(filePath, csvContent);
      return true;
    } catch (err: unknown) {
      console.error('CSV export error:', err);
      return false;
    }
  }

  private generateSku(productName: string): string {
    const prefix = productName.substring(0, 3).toUpperCase();
    const timestamp = Date.now().toString().slice(-6);
    return `${prefix}-${timestamp}`;
  }

  private recordStockTransaction(
    productId: string,
    type: 'in' | 'out' | 'adjustment',
    quantity: number,
    unitCost: number,
    referenceId?: string | null,
    referenceType?: string,
    reason?: string,
    userId?: string
  ): void {
    const sql = `
      INSERT INTO stock_transactions (
        id, product_id, transaction_type, quantity, unit_cost,
        reference_id, reference_type, reason, user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    this.db.run(sql, [
      this.db.generateId(),
      productId,
      type,
      quantity,
      unitCost,
      referenceId ?? null,
      referenceType ?? null,
      reason ?? null,
      userId ?? null,
    ]);
  }
}
