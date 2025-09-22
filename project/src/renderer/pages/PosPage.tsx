import React, { useState, useEffect, useCallback } from 'react';
import { Search, ShoppingCart, Plus, Minus, Trash2, CreditCard, DollarSign } from 'lucide-react';
import { Product, CartItem, Customer } from '../../shared/types';
import LoadingSpinner from '../components/LoadingSpinner';

export default function PosPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [paymentData, setPaymentData] = useState({
    method: 'cash',
    paidAmount: 0,
    notes: ''
  });

  useEffect(() => {
    loadCustomers();
    loadCart();
  }, []);

  const searchProducts = useCallback(async (term: string) => {
    try {
      setIsLoading(true);
      const results = await window.electronAPI!.pos.searchProducts(term);
      setProducts(results);
    } catch (error) {
      console.error('Failed to search products:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (searchTerm.length >= 2) {
      void searchProducts(searchTerm);
    } else {
      setProducts([]);
    }
  }, [searchTerm, searchProducts]);

  const loadCustomers = async () => {
    try {
      const customerList = await window.electronAPI!.customers.getAll();
      setCustomers(customerList);
    } catch (error) {
      console.error('Failed to load customers:', error);
    }
  };

  const loadCart = async () => {
    try {
      const currentCart = await window.electronAPI!.pos.getCart();
      setCart(currentCart);
    } catch (error) {
      console.error('Failed to load cart:', error);
    }
  };

  const addToCart = async (product: Product) => {
    try {
      const updatedCart = await window.electronAPI!.pos.addToCart(product.id, 1);
      setCart(updatedCart);
    } catch (error) {
      console.error('Failed to add to cart:', error);
      alert('Failed to add product to cart');
    }
  };

  const updateQuantity = async (productId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      await removeFromCart(productId);
      return;
    }

    try {
      const currentItem = cart.find(item => item.product.id === productId);
      if (currentItem) {
        const difference = newQuantity - currentItem.quantity;
        const updatedCart = await window.electronAPI!.pos.addToCart(productId, difference);
        setCart(updatedCart);
      }
    } catch (error) {
      console.error('Failed to update quantity:', error);
    }
  };

  const removeFromCart = async (productId: string) => {
    try {
      const updatedCart = await window.electronAPI!.pos.removeFromCart(productId);
      setCart(updatedCart);
    } catch (error) {
      console.error('Failed to remove from cart:', error);
    }
  };

  const clearCart = async () => {
    try {
      await window.electronAPI!.pos.clearCart();
      setCart([]);
    } catch (error) {
      console.error('Failed to clear cart:', error);
    }
  };

  const calculateTotals = () => {
    const subtotal = cart.reduce((sum, item) => sum + item.lineTotal, 0);
    const tax = cart.reduce((sum, item) => {
      return sum + (item.lineTotal * item.product.taxRate) / 100;
    }, 0);
    const total = subtotal + tax;

    return { subtotal, tax, total };
  };

  const handlePayment = async () => {
    const { total } = calculateTotals();

    if (paymentData.paidAmount < total) {
      alert('Insufficient payment amount');
      return;
    }

    try {
      setIsLoading(true);

      const currentUser = await window.electronAPI!.auth.getCurrentUser();

      const saleData = {
        customerId: selectedCustomer?.id,
        userId: currentUser?.id || 'admin-001',
        paymentMethod: paymentData.method,
        paidAmount: paymentData.paidAmount,
        notes: paymentData.notes
      };

      const sale = await window.electronAPI!.pos.processSale(saleData);

      setCart([]);
      setSelectedCustomer(null);
      setShowPayment(false);
      setPaymentData({ method: 'cash', paidAmount: 0, notes: '' });
      setSearchTerm('');
      setProducts([]);

      alert(`Sale completed successfully! Receipt ID: ${sale.id.substring(0, 8).toUpperCase()}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to process sale';
      console.error('Failed to process sale:', err);
      alert(`Failed to process sale: ${msg}`);
    } finally {
      setIsLoading(false);
    }
  };

  const { subtotal, tax, total } = calculateTotals();
  const change = Math.max(0, paymentData.paidAmount - total);

  return (
    <div className="h-full flex">
      {/* Left Panel - Product Search & Selection */}
      <div className="flex-1 flex flex-col mr-6">
        {/* Search Bar */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Point of Sale
          </h1>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              placeholder="Search products by name, SKU, or barcode... (F2)"
              data-search-input
            />
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <LoadingSpinner />
            </div>
          ) : products.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="card hover:shadow-lg transition-shadow cursor-pointer"
                  onClick={() => addToCart(product)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-gray-900 dark:text-white line-clamp-2">
                      {product.name}
                    </h3>
                    <button className="text-blue-600 hover:text-blue-800 dark:text-blue-400">
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                    SKU: {product.sku}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold text-green-600 dark:text-green-400">
                      ${product.sellingPrice.toFixed(2)}
                    </span>
                    <span className="text-sm text-gray-500 dark:text-gray-400">
                      Stock: {product.currentStock}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : searchTerm.length >= 2 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 dark:text-gray-400">
                No products found matching "{searchTerm}"
              </p>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-500 dark:text-gray-400">
                Start typing to search for products...
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right Panel - Cart & Checkout */}
      <div className="w-96 flex flex-col">
        {/* Customer Selection */}
        <div className="card mb-4">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-3">
            Customer (Optional)
          </h3>
          <select
            value={selectedCustomer?.id || ''}
            onChange={(e) => {
              const customer = customers.find(c => c.id === e.target.value);
              setSelectedCustomer(customer || null);
            }}
            className="input-field"
          >
            <option value="">Walk-in Customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </div>

        {/* Cart */}
        <div className="card flex-1 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900 dark:text-white flex items-center">
              <ShoppingCart className="h-5 w-5 mr-2" />
              Cart ({cart.length})
            </h3>
            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-red-600 hover:text-red-800 dark:text-red-400"
                title="Clear Cart"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto mb-4">
            {cart.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500 dark:text-gray-400">
                  Your cart is empty
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <div key={item.product.id} className="border-b border-gray-200 dark:border-gray-700 pb-3">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900 dark:text-white text-sm">
                          {item.product.name}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          ${item.unitPrice.toFixed(2)} each
                        </p>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-red-600 hover:text-red-800 dark:text-red-400 ml-2"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                          className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center hover:bg-gray-300 dark:hover:bg-gray-600"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-8 text-center font-medium text-gray-900 dark:text-white">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                          className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center hover:bg-gray-300 dark:hover:bg-gray-600"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                      <span className="font-semibold text-gray-900 dark:text-white">
                        ${item.lineTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Totals */}
          {cart.length > 0 && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Subtotal:</span>
                  <span className="text-gray-900 dark:text-white">${subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Tax:</span>
                  <span className="text-gray-900 dark:text-white">${tax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold border-t border-gray-200 dark:border-gray-700 pt-2">
                  <span className="text-gray-900 dark:text-white">Total:</span>
                  <span className="text-gray-900 dark:text-white">${total.toFixed(2)}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setPaymentData({ ...paymentData, paidAmount: total });
                  setShowPayment(true);
                }}
                className="w-full btn-primary mt-4"
                data-process-payment
              >
                Process Payment (F5)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      {showPayment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-96 max-w-full mx-4">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Process Payment
            </h3>

            <div className="space-y-4">
              {/* Total Amount */}
              <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                <div className="text-center">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Total Amount</p>
                  <p className="text-3xl font-bold text-gray-900 dark:text-white">
                    ${total.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Payment Method
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setPaymentData({ ...paymentData, method: 'cash' })}
                    className={`p-3 rounded-lg border text-center ${
                      paymentData.method === 'cash'
                        ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-900/20 dark:border-blue-400 dark:text-blue-300'
                        : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    <DollarSign className="h-6 w-6 mx-auto mb-1" />
                    <span className="text-sm font-medium">Cash</span>
                  </button>
                  <button
                    onClick={() => setPaymentData({ ...paymentData, method: 'card' })}
                    className={`p-3 rounded-lg border text-center ${
                      paymentData.method === 'card'
                        ? 'bg-blue-50 border-blue-500 text-blue-700 dark:bg-blue-900/20 dark:border-blue-400 dark:text-blue-300'
                        : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    <CreditCard className="h-6 w-6 mx-auto mb-1" />
                    <span className="text-sm font-medium">Card</span>
                  </button>
                </div>
              </div>

              {/* Amount Paid */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Amount Paid
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={paymentData.paidAmount}
                  onChange={(e) =>
                    setPaymentData({
                      ...paymentData,
                      paidAmount: parseFloat(e.target.value) || 0
                    })
                  }
                  className="input-field"
                  placeholder="0.00"
                />
              </div>

              {/* Change */}
              {change > 0 && (
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                  <div className="text-center">
                    <p className="text-sm text-green-600 dark:text-green-400">Change</p>
                    <p className="text-2xl font-bold text-green-700 dark:text-green-300">
                      ${change.toFixed(2)}
                    </p>
                  </div>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Notes (Optional)
                </label>
                <textarea
                  value={paymentData.notes}
                  onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
                  className="input-field h-20 resize-none"
                  placeholder="Add any notes..."
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex space-x-3 mt-6">
              <button
                onClick={() => setShowPayment(false)}
                className="flex-1 btn-secondary"
                disabled={isLoading}
              >
                Cancel
              </button>
              <button
                onClick={handlePayment}
                disabled={isLoading || paymentData.paidAmount < total}
                className="flex-1 btn-primary flex items-center justify-center"
              >
                {isLoading ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Processing...
                  </>
                ) : (
                  'Complete Sale'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
