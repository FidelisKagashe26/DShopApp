import React, { useState, useCallback, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, Package, AlertTriangle, Upload, Download, Barcode } from 'lucide-react';
import { Product } from '../../shared/types';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/LoadingSpinner';

// Helpers & local types
const getErrorMessage = (e: unknown): string => {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try { return JSON.stringify(e); } catch { return String(e); }
};

type StockAdjustment = { quantity: number; reason: string };
type ImportResult = { imported: number; errors: string[] };

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showLowStock, setShowLowStock] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    sku: '',
    barcode: '',
    costPrice: 0,
    sellingPrice: 0,
    taxRate: 0,
    currentStock: 0,
    minStockLevel: 0,
    maxStockLevel: 0,
    unit: 'pcs',
    notes: ''
  });

  const loadProducts = useCallback(async () => {
    try {
      setIsLoading(true);
      const productList = showLowStock
        ? await window.electronAPI!.inventory.getLowStock()
        : await window.electronAPI!.inventory.getAll();
      setProducts(productList);
    } catch (error: unknown) {
      console.error('Failed to load products:', error);
      alert(`Failed to load products: ${getErrorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  }, [showLowStock]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      alert('Product name is required');
      return;
    }

    try {
      setIsLoading(true);

      if (editingProduct) {
        await window.electronAPI!.inventory.update(editingProduct.id, formData);
      } else {
        await window.electronAPI!.inventory.create(formData);
      }

      await loadProducts();
      resetForm();
      setShowModal(false);
    } catch (error: unknown) {
      console.error('Failed to save product:', error);
      alert(`Failed to save product: ${getErrorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      description: product.description || '',
      sku: product.sku,
      barcode: product.barcode || '',
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice,
      taxRate: product.taxRate,
      currentStock: product.currentStock,
      minStockLevel: product.minStockLevel,
      maxStockLevel: product.maxStockLevel,
      unit: product.unit,
      notes: product.notes || ''
    });
    setShowModal(true);
  };

  const handleDelete = async (product: Product) => {
    if (!confirm(`Are you sure you want to delete product "${product.name}"?`)) {
      return;
    }

    try {
      await window.electronAPI!.inventory.delete(product.id);
      await loadProducts();
    } catch (error: unknown) {
      console.error('Failed to delete product:', error);
      alert(`Failed to delete product: ${getErrorMessage(error)}`);
    }
  };

  const handleStockAdjustment = async (product: Product) => {
    const adjustment = prompt(`Current stock: ${product.currentStock}\nEnter adjustment (+/- quantity):`);
    if (!adjustment) return;

    const quantity = parseInt(adjustment, 10);
    if (isNaN(quantity)) {
      alert('Please enter a valid number');
      return;
    }

    const reason = prompt('Reason for adjustment:') || 'Manual adjustment';

    try {
      const payload: StockAdjustment = { quantity, reason };
      await window.electronAPI!.inventory.adjustStock(product.id, payload);
      await loadProducts();
    } catch (error: unknown) {
      console.error('Failed to adjust stock:', error);
      alert(`Failed to adjust stock: ${getErrorMessage(error)}`);
    }
  };

  const handleImportCSV = async () => {
    try {
      const filePath = await window.electronAPI!.selectFile([
        { name: 'CSV Files', extensions: ['csv'] }
      ]);

      if (filePath) {
        const result: ImportResult = await window.electronAPI!.inventory.importCsv(filePath);
        alert(`Import completed: ${result.imported} products imported. ${result.errors.length} errors.`);
        if (result.errors.length > 0) {
          console.error('Import errors:', result.errors);
        }
        await loadProducts();
      }
    } catch (error: unknown) {
      console.error('Failed to import CSV:', error);
      alert(`Failed to import CSV: ${getErrorMessage(error)}`);
    }
  };

  const handleExportCSV = async () => {
    try {
      const filePath = await window.electronAPI!.selectDirectory();
      if (filePath) {
        const exportPath = `${filePath}/inventory-export-${Date.now()}.csv`;
        await window.electronAPI!.inventory.exportCsv(exportPath);
        alert(`Inventory exported to: ${exportPath}`);
      }
    } catch (error: unknown) {
      console.error('Failed to export CSV:', error);
      alert(`Failed to export CSV: ${getErrorMessage(error)}`);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      sku: '',
      barcode: '',
      costPrice: 0,
      sellingPrice: 0,
      taxRate: 0,
      currentStock: 0,
      minStockLevel: 0,
      maxStockLevel: 0,
      unit: 'pcs',
      notes: ''
    });
    setEditingProduct(null);
  };

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.sku.toLowerCase().includes(searchTerm.toLowerCase()) ||
    product.barcode?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStockStatus = (product: Product) => {
    if (product.currentStock <= 0) return { status: 'out', color: 'text-red-600 dark:text-red-400' };
    if (product.currentStock <= product.minStockLevel) return { status: 'low', color: 'text-orange-600 dark:text-orange-400' };
    return { status: 'good', color: 'text-green-600 dark:text-green-400' };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Inventory Management
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Manage your product catalog and stock levels
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={handleImportCSV}
            className="btn-secondary flex items-center"
          >
            <Upload className="h-5 w-5 mr-2" />
            Import CSV
          </button>
          <button
            onClick={handleExportCSV}
            className="btn-secondary flex items-center"
          >
            <Download className="h-5 w-5 mr-2" />
            Export CSV
          </button>
          <button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="btn-primary flex items-center"
          >
            <Plus className="h-5 w-5 mr-2" />
            Add Product
          </button>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="card">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              placeholder="Search by name, SKU, or barcode..."
            />
          </div>
          <div className="flex items-center space-x-3">
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={showLowStock}
                onChange={(e) => setShowLowStock(e.target.checked)}
                className="mr-2"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Show Low Stock Only
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Product List */}
      <div className="card">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner />
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-12">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 dark:text-gray-400">
              {searchTerm ? 'No products found matching your search' : 'No products in inventory'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="table-header">Product</th>
                  <th className="table-header">SKU/Barcode</th>
                  <th className="table-header">Pricing</th>
                  <th className="table-header">Stock</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredProducts.map((product) => {
                  const stockStatus = getStockStatus(product);
                  return (
                    <tr key={product.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="table-cell">
                        <div>
                          <div className="font-medium text-gray-900 dark:text-white">
                            {product.name}
                          </div>
                          {product.description && (
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {product.description.substring(0, 50)}...
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="space-y-1">
                          <div className="text-sm font-mono">
                            SKU: {product.sku}
                          </div>
                          {product.barcode && (
                            <div className="text-sm font-mono text-gray-500 dark:text-gray-400 flex items-center">
                              <Barcode className="h-4 w-4 mr-1" />
                              {product.barcode}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="space-y-1">
                          <div className="text-sm">
                            Cost: <span className="font-medium">${product.costPrice.toFixed(2)}</span>
                          </div>
                          <div className="text-sm">
                            Sell: <span className="font-medium text-green-600 dark:text-green-400">
                              ${product.sellingPrice.toFixed(2)}
                            </span>
                          </div>
                          {product.taxRate > 0 && (
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              Tax: {product.taxRate}%
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="space-y-1">
                          <div className={`font-medium ${stockStatus.color}`}>
                            {product.currentStock} {product.unit}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            Min: {product.minStockLevel} | Max: {product.maxStockLevel}
                          </div>
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center">
                          {stockStatus.status === 'out' && (
                            <div className="flex items-center text-red-600 dark:text-red-400">
                              <AlertTriangle className="h-4 w-4 mr-1" />
                              Out of Stock
                            </div>
                          )}
                          {stockStatus.status === 'low' && (
                            <div className="flex items-center text-orange-600 dark:text-orange-400">
                              <AlertTriangle className="h-4 w-4 mr-1" />
                              Low Stock
                            </div>
                          )}
                          {stockStatus.status === 'good' && (
                            <div className="text-green-600 dark:text-green-400">
                              In Stock
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleStockAdjustment(product)}
                            className="text-blue-600 hover:text-blue-800 dark:text-blue-400"
                            title="Adjust Stock"
                          >
                            <Package className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(product)}
                            className="text-blue-600 hover:text-blue-800 dark:text-blue-400"
                            title="Edit Product"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(product)}
                            className="text-red-600 hover:text-red-800 dark:text-red-400"
                            title="Delete Product"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Product Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          resetForm();
        }}
        title={editingProduct ? 'Edit Product' : 'Add New Product'}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Product Name *
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input-field"
                placeholder="Enter product name"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                SKU
              </label>
              <input
                type="text"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                className="input-field"
                placeholder="Auto-generated if empty"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Barcode
              </label>
              <input
                type="text"
                value={formData.barcode}
                onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                className="input-field"
                placeholder="Enter barcode"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Unit
              </label>
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="input-field"
              >
                <option value="pcs">Pieces</option>
                <option value="kg">Kilograms</option>
                <option value="lbs">Pounds</option>
                <option value="liters">Liters</option>
                <option value="meters">Meters</option>
                <option value="boxes">Boxes</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Cost Price ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.costPrice}
                onChange={(e) => setFormData({ ...formData, costPrice: parseFloat(e.target.value) || 0 })}
                className="input-field"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Selling Price ($)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.sellingPrice}
                onChange={(e) => setFormData({ ...formData, sellingPrice: parseFloat(e.target.value) || 0 })}
                className="input-field"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.taxRate}
                onChange={(e) => setFormData({ ...formData, taxRate: parseFloat(e.target.value) || 0 })}
                className="input-field"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Current Stock
              </label>
              <input
                type="number"
                value={formData.currentStock}
                onChange={(e) => setFormData({ ...formData, currentStock: parseInt(e.target.value, 10) || 0 })}
                className="input-field"
                placeholder="0"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Minimum Stock Level
              </label>
              <input
                type="number"
                value={formData.minStockLevel}
                onChange={(e) => setFormData({ ...formData, minStockLevel: parseInt(e.target.value, 10) || 0 })}
                className="input-field"
                placeholder="0"
              />
            </div>

            <div>
              <label className="block text sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Maximum Stock Level
              </label>
              <input
                type="number"
                value={formData.maxStockLevel}
                onChange={(e) => setFormData({ ...formData, maxStockLevel: parseInt(e.target.value, 10) || 0 })}
                className="input-field"
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="input-field h-20 resize-none"
              placeholder="Product description"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Notes
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="input-field h-20 resize-none"
              placeholder="Additional notes"
            />
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={() => {
                setShowModal(false);
                resetForm();
              }}
              className="flex-1 btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 btn-primary flex items-center justify-center"
            >
              {isLoading ? (
                <>
                  <LoadingSpinner size="sm" className="mr-2" />
                  Saving...
                </>
              ) : (
                editingProduct ? 'Update Product' : 'Add Product'
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
