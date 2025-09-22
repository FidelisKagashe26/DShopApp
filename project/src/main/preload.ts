import { contextBridge, ipcRenderer } from 'electron';
import { IpcApi } from '../shared/types/ipc';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
const electronAPI: IpcApi = {
  // Database operations
  query: (sql, params) => ipcRenderer.invoke('db:query', sql, params),
  run: (sql, params) => ipcRenderer.invoke('db:run', sql, params),
  all: (sql, params) => ipcRenderer.invoke('db:all', sql, params),
  get: (sql, params) => ipcRenderer.invoke('db:get', sql, params),

  // Business operations
  pos: {
    createSale: (sale) => ipcRenderer.invoke('pos:create-sale', sale),
    searchProducts: (term) => ipcRenderer.invoke('pos:search-products', term),
    addToCart: (productId, quantity) =>
      ipcRenderer.invoke('pos:add-to-cart', productId, quantity),
    removeFromCart: (productId) =>
      ipcRenderer.invoke('pos:remove-from-cart', productId),
    clearCart: () => ipcRenderer.invoke('pos:clear-cart'),
    getCart: () => ipcRenderer.invoke('pos:get-cart'),
    processSale: (saleData) => ipcRenderer.invoke('pos:process-sale', saleData),
  },

  customers: {
    getAll: () => ipcRenderer.invoke('customers:get-all'),
    getById: (id) => ipcRenderer.invoke('customers:get-by-id', id),
    create: (customer) => ipcRenderer.invoke('customers:create', customer),
    update: (id, customer) =>
      ipcRenderer.invoke('customers:update', id, customer),
    delete: (id) => ipcRenderer.invoke('customers:delete', id),
    getBalance: (id) => ipcRenderer.invoke('customers:get-balance', id),
    recordPayment: (payment) =>
      ipcRenderer.invoke('customers:record-payment', payment),
  },

  inventory: {
    getAll: () => ipcRenderer.invoke('inventory:get-all'),
    getById: (id) => ipcRenderer.invoke('inventory:get-by-id', id),
    create: (product) => ipcRenderer.invoke('inventory:create', product),
    update: (id, product) =>
      ipcRenderer.invoke('inventory:update', id, product),
    delete: (id) => ipcRenderer.invoke('inventory:delete', id),
    adjustStock: (productId, adjustment) =>
      ipcRenderer.invoke('inventory:adjust-stock', productId, adjustment),
    getLowStock: () => ipcRenderer.invoke('inventory:get-low-stock'),
    importCsv: (filePath) => ipcRenderer.invoke('inventory:import-csv', filePath),
    exportCsv: (filePath) => ipcRenderer.invoke('inventory:export-csv', filePath),
  },

  reports: {
    generateSalesReport: (params) =>
      ipcRenderer.invoke('reports:sales-report', params),
    generateProfitLoss: (params) =>
      ipcRenderer.invoke('reports:profit-loss', params),
    generateCustomerStatement: (customerId, params) =>
      ipcRenderer.invoke('reports:customer-statement', customerId, params),
    exportToPdf: (reportData, type) =>
      ipcRenderer.invoke('reports:export-pdf', reportData, type),
    exportToCsv: (reportData, type) =>
      ipcRenderer.invoke('reports:export-csv', reportData, type),
  },

  settings: {
    get: (key) => ipcRenderer.invoke('settings:get', key),
    set: (key, value) => ipcRenderer.invoke('settings:set', key, value),
    getShopProfile: () => ipcRenderer.invoke('settings:get-shop-profile'),
    updateShopProfile: (profile) =>
      ipcRenderer.invoke('settings:update-shop-profile', profile),
  },

  backup: {
    create: () => ipcRenderer.invoke('backup:create'),
    restore: (filePath) => ipcRenderer.invoke('backup:restore', filePath),
    scheduleAutoBackup: (enabled) =>
      ipcRenderer.invoke('backup:schedule-auto', enabled),
  },

  auth: {
    login: (credentials) => ipcRenderer.invoke('auth:login', credentials),
    logout: () => ipcRenderer.invoke('auth:logout'),
    getCurrentUser: () => ipcRenderer.invoke('auth:current-user'),
    changePassword: (oldPassword, newPassword) =>
      ipcRenderer.invoke('auth:change-password', oldPassword, newPassword),
    resetPassword: (recoveryCode, newPassword) =>
      ipcRenderer.invoke('auth:reset-password', recoveryCode, newPassword),
  },

  // File operations
  selectFile: (filters) => ipcRenderer.invoke('file:select', filters),
  selectDirectory: () => ipcRenderer.invoke('file:select-directory'),

  // Window operations
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),

  // System
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  checkForUpdates: () => ipcRenderer.invoke('app:check-updates'),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
