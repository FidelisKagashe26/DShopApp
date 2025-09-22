import React, { useState, useEffect } from 'react';
import { Save, Store, User, Shield, Database, Palette, Bell } from 'lucide-react';
import { ShopProfile } from '../../shared/types';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import LoadingSpinner from '../components/LoadingSpinner';

type ActiveTab = 'shop' | 'user' | 'security' | 'system' | 'appearance' | 'notifications';

const getErrorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('shop');
  const [isLoading, setIsLoading] = useState(false);
  const [shopProfile, setShopProfile] = useState<ShopProfile>({
    id: 1,
    name: '',
    address: '',
    phone: '',
    email: '',
    taxId: '',
    logoPath: '',
    receiptFooter: '',
    currency: 'USD',
    timezone: 'UTC',
    createdAt: '',
    updatedAt: ''
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [settings, setSettings] = useState({
    taxRate: 10,
    receiptPrinter: false,
    backupEnabled: true,
    backupInterval: 24,
    posShortcuts: true,
    notifications: true
  });

  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    loadShopProfile();
    loadSettings();
  }, []);

  const loadShopProfile = async () => {
    try {
      const profile = await window.electronAPI!.settings.getShopProfile();
      setShopProfile(profile);
    } catch (error) {
      console.error('Failed to load shop profile:', error);
    }
  };

  const loadSettings = async () => {
    try {
      const taxRate = await window.electronAPI!.settings.get('tax_rate');
      const receiptPrinter = await window.electronAPI!.settings.get('receipt_printer');
      const backupEnabled = await window.electronAPI!.settings.get('backup_enabled');
      const backupInterval = await window.electronAPI!.settings.get('backup_interval');
      const posShortcuts = await window.electronAPI!.settings.get('pos_shortcuts');
      const notifications = await window.electronAPI!.settings.get('notifications');

      const str = (v: unknown) =>
        typeof v === 'string' ? v : v == null ? '' : String(v);

      setSettings({
        taxRate: parseFloat(str(taxRate)) || 10,
        receiptPrinter: str(receiptPrinter) === 'true',
        backupEnabled: str(backupEnabled) !== 'false',
        backupInterval: parseInt(str(backupInterval), 10) || 24,
        posShortcuts: str(posShortcuts) !== 'false',
        notifications: str(notifications) !== 'false'
      });
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const saveShopProfile = async () => {
    try {
      setIsLoading(true);
      await window.electronAPI!.settings.updateShopProfile(shopProfile);
      alert('Shop profile updated successfully!');
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      console.error('Failed to save shop profile:', err);
      alert(`Failed to save shop profile: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setIsLoading(true);

      await window.electronAPI!.settings.set('tax_rate', settings.taxRate.toString());
      await window.electronAPI!.settings.set('receipt_printer', settings.receiptPrinter.toString());
      await window.electronAPI!.settings.set('backup_enabled', settings.backupEnabled.toString());
      await window.electronAPI!.settings.set('backup_interval', settings.backupInterval.toString());
      await window.electronAPI!.settings.set('pos_shortcuts', settings.posShortcuts.toString());
      await window.electronAPI!.settings.set('notifications', settings.notifications.toString());

      // Update backup schedule
      await window.electronAPI!.backup.scheduleAutoBackup(settings.backupEnabled);

      alert('Settings saved successfully!');
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      console.error('Failed to save settings:', err);
      alert(`Failed to save settings: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const changePassword = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert('New passwords do not match');
      return;
    }

    if (passwordData.newPassword.length < 6) {
      alert('Password must be at least 6 characters long');
      return;
    }

    try {
      setIsLoading(true);
      await window.electronAPI!.auth.changePassword(
        passwordData.currentPassword,
        passwordData.newPassword
      );

      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });

      alert('Password changed successfully!');
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      console.error('Failed to change password:', err);
      alert(`Failed to change password: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const createBackup = async () => {
    try {
      setIsLoading(true);
      const backupPath = await window.electronAPI!.backup.create();
      alert(`Backup created successfully at: ${backupPath}`);
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      console.error('Failed to create backup:', err);
      alert(`Failed to create backup: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const restoreBackup = async () => {
    if (!confirm('This will replace all current data. Are you sure?')) {
      return;
    }

    try {
      const filePath = await window.electronAPI!.selectFile([
        { name: 'Database Files', extensions: ['db'] }
      ]);

      if (filePath) {
        setIsLoading(true);
        await window.electronAPI!.backup.restore(filePath);
        alert('Backup restored successfully! Please restart the application.');
      }
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      console.error('Failed to restore backup:', err);
      alert(`Failed to restore backup: ${message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const tabs: Array<{
    id: ActiveTab;
    name: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  }> = [
    { id: 'shop', name: 'Shop Profile', icon: Store },
    { id: 'user', name: 'User Account', icon: User },
    { id: 'security', name: 'Security', icon: Shield },
    { id: 'system', name: 'System', icon: Database },
    { id: 'appearance', name: 'Appearance', icon: Palette },
    { id: 'notifications', name: 'Notifications', icon: Bell }
  ];

  const renderShopProfile = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Shop Information
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Shop Name *
            </label>
            <input
              type="text"
              value={shopProfile.name}
              onChange={(e) => setShopProfile({ ...shopProfile, name: e.target.value })}
              className="input-field"
              placeholder="Enter shop name"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Phone Number
            </label>
            <input
              type="tel"
              value={shopProfile.phone || ''}
              onChange={(e) => setShopProfile({ ...shopProfile, phone: e.target.value })}
              className="input-field"
              placeholder="Enter phone number"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Email Address
            </label>
            <input
              type="email"
              value={shopProfile.email || ''}
              onChange={(e) => setShopProfile({ ...shopProfile, email: e.target.value })}
              className="input-field"
              placeholder="Enter email address"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Tax ID
            </label>
            <input
              type="text"
              value={shopProfile.taxId || ''}
              onChange={(e) => setShopProfile({ ...shopProfile, taxId: e.target.value })}
              className="input-field"
              placeholder="Enter tax ID"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Currency
            </label>
            <select
              value={shopProfile.currency}
              onChange={(e) => setShopProfile({ ...shopProfile, currency: e.target.value })}
              className="input-field"
            >
              <option value="USD">USD - US Dollar</option>
              <option value="EUR">EUR - Euro</option>
              <option value="GBP">GBP - British Pound</option>
              <option value="TZS">TZS - Tanzanian Shilling</option>
              <option value="KES">KES - Kenyan Shilling</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Timezone
            </label>
            <select
              value={shopProfile.timezone}
              onChange={(e) => setShopProfile({ ...shopProfile, timezone: e.target.value })}
              className="input-field"
            >
              <option value="UTC">UTC</option>
              <option value="Africa/Dar_es_Salaam">East Africa Time</option>
              <option value="America/New_York">Eastern Time</option>
              <option value="Europe/London">GMT</option>
            </select>
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Address
          </label>
          <textarea
            value={shopProfile.address || ''}
            onChange={(e) => setShopProfile({ ...shopProfile, address: e.target.value })}
            className="input-field h-20 resize-none"
            placeholder="Enter shop address"
          />
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Receipt Footer
          </label>
          <textarea
            value={shopProfile.receiptFooter || ''}
            onChange={(e) => setShopProfile({ ...shopProfile, receiptFooter: e.target.value })}
            className="input-field h-20 resize-none"
            placeholder="Thank you for your business!"
          />
        </div>
      </div>

      <button onClick={saveShopProfile} disabled={isLoading} className="btn-primary flex items-center">
        {isLoading ? (
          <>
            <LoadingSpinner size="sm" className="mr-2" />
            Saving...
          </>
        ) : (
          <>
            <Save className="h-5 w-5 mr-2" />
            Save Shop Profile
          </>
        )}
      </button>
    </div>
  );

  const renderUserAccount = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Account Information</h3>
        <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Username</label>
              <p className="text-gray-900 dark:text-white font-medium">{user?.username}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Role</label>
              <p className="text-gray-900 dark:text-white font-medium capitalize">{user?.role}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Last Login</label>
              <p className="text-gray-900 dark:text-white font-medium">
                {user?.lastLogin ? new Date(user.lastLogin).toLocaleString() : 'Never'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Change Password</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Current Password</label>
            <input
              type="password"
              value={passwordData.currentPassword}
              onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
              className="input-field"
              placeholder="Enter current password"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">New Password</label>
            <input
              type="password"
              value={passwordData.newPassword}
              onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
              className="input-field"
              placeholder="Enter new password"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Confirm New Password
            </label>
            <input
              type="password"
              value={passwordData.confirmPassword}
              onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
              className="input-field"
              placeholder="Confirm new password"
            />
          </div>

          <button
            onClick={changePassword}
            disabled={isLoading || !passwordData.currentPassword || !passwordData.newPassword}
            className="btn-primary"
          >
            {isLoading ? 'Changing...' : 'Change Password'}
          </button>
        </div>
      </div>
    </div>
  );

  const renderSecurity = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Recovery Options</h3>
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">Password Recovery Codes</h4>
          <p className="text-sm text-blue-800 dark:text-blue-200 mb-3">Use these codes if you forget your password:</p>
          <div className="space-y-2 text-sm font-mono">
            <div>
              User Recovery Code: <strong>RECOVER2024POS</strong>
            </div>
            <div>
              Manufacturer Code: <strong>MANU2024POS!</strong>
            </div>
          </div>
          <p className="text-xs text-blue-700 dark:text-blue-300 mt-3">
            Keep these codes safe and secure. The manufacturer code works for all users.
          </p>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Data Backup & Restore</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white">Create Backup</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">Create a backup of your database</p>
            </div>
            <button onClick={createBackup} disabled={isLoading} className="btn-primary">
              {isLoading ? 'Creating...' : 'Create Backup'}
            </button>
          </div>

          <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white">Restore Backup</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">Restore from a backup file</p>
            </div>
            <button onClick={restoreBackup} disabled={isLoading} className="btn-secondary">
              {isLoading ? 'Restoring...' : 'Restore Backup'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderSystem = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">System Settings</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Default Tax Rate (%)
            </label>
            <input
              type="number"
              step="0.01"
              value={settings.taxRate}
              onChange={(e) => setSettings({ ...settings, taxRate: parseFloat(e.target.value) || 0 })}
              className="input-field"
              placeholder="10.00"
            />
          </div>

          <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white">Receipt Printer</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">Enable automatic receipt printing</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.receiptPrinter}
                onChange={(e) => setSettings({ ...settings, receiptPrinter: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white">POS Keyboard Shortcuts</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">Enable F1-F12 shortcuts for POS operations</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.posShortcuts}
                onChange={(e) => setSettings({ ...settings, posShortcuts: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white">Automatic Backups</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">Enable daily automatic database backups</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.backupEnabled}
                onChange={(e) => setSettings({ ...settings, backupEnabled: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {settings.backupEnabled && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Backup Interval (Hours)
              </label>
              <input
                type="number"
                value={settings.backupInterval}
                onChange={(e) =>
                  setSettings({ ...settings, backupInterval: parseInt(e.target.value, 10) || 24 })
                }
                className="input-field"
                placeholder="24"
                min={1}
                max={168}
              />
            </div>
          )}
        </div>

        <button onClick={saveSettings} disabled={isLoading} className="btn-primary flex items-center">
          {isLoading ? (
            <>
              <LoadingSpinner size="sm" className="mr-2" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-5 w-5 mr-2" />
              Save Settings
            </>
          )}
        </button>
      </div>
    </div>
  );

  const renderAppearance = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Theme Settings</h3>
        <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
          <div>
            <h4 className="font-medium text-gray-900 dark:text-white">Dark Mode</h4>
            <p className="text-sm text-gray-600 dark:text-gray-400">Switch between light and dark themes</p>
          </div>
          <button
            onClick={toggleTheme}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              theme === 'dark'
                ? 'bg-gray-800 text-white border border-gray-600'
                : 'bg-white text-gray-900 border border-gray-300'
            }`}
          >
            {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
          </button>
        </div>
      </div>
    </div>
  );

  const renderNotifications = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Notification Settings</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-gray-700 rounded-lg">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-white">System Notifications</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">Show notifications for system events</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.notifications}
                onChange={(e) => setSettings({ ...settings, notifications: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
      </div>
    </div>
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'shop':
        return renderShopProfile();
      case 'user':
        return renderUserAccount();
      case 'security':
        return renderSecurity();
      case 'system':
        return renderSystem();
      case 'appearance':
        return renderAppearance();
      case 'notifications':
        return renderNotifications();
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
        <p className="text-gray-600 dark:text-gray-400">
          Manage your shop profile, user account, and system preferences
        </p>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Sidebar */}
        <div className="lg:w-64">
          <nav className="space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    activeTab === tab.id
                      ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-100'
                      : 'text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
                  }`}
                >
                  <Icon className="mr-3 h-5 w-5" />
                  {tab.name}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1">
          <div className="card">{renderTabContent()}</div>
        </div>
      </div>
    </div>
  );
}
