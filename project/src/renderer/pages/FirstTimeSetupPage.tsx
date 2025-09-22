import React, { useState } from 'react';
import { Store, User, Shield, CheckCircle } from 'lucide-react';
import { ShopProfile } from '../../shared/types';
import LoadingSpinner from '../components/LoadingSpinner';

type ShopForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
  currency: string;
};

type AdminForm = {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
};

interface FirstTimeSetupPageProps {
  onComplete: () => void;
}

// Helper to stringify unknown errors
const getErrorMessage = (e: unknown): string => {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try { return JSON.stringify(e); } catch { return String(e); }
};

// Detect if we're running inside Electron (preload exposed API)
const isElectron = typeof window !== 'undefined' && !!window.electronAPI;

// Minimal default profile for web fallback
const defaultProfile: ShopProfile = {
  id: 1,
  name: 'Your Shop Name',
  address: '',
  phone: '',
  email: '',
  taxId: '',
  logoPath: '',
  receiptFooter: '',
  currency: 'USD',
  timezone: 'UTC',
  createdAt: '',
  updatedAt: '',
};

// Tiny wrappers so this page works in Electron *and* in a browser preview
const api = {
  updateShopProfile: async (profile: Partial<ShopProfile>): Promise<ShopProfile> => {
    if (isElectron) {
      return window.electronAPI!.settings.updateShopProfile(profile);
    }
    // Browser fallback: persist to localStorage and return merged profile
    const merged = { ...defaultProfile, ...profile };
    localStorage.setItem('shop_profile', JSON.stringify(merged));
    return merged as ShopProfile;
  },
  setSetting: async (key: string, value: unknown): Promise<boolean> => {
    if (isElectron) {
      return window.electronAPI!.settings.set(key, value);
    }
    localStorage.setItem(
      key,
      typeof value === 'string' ? value : JSON.stringify(value)
    );
    return true;
  },
  // Update admin user — in Electron use SQL; in web just stash a stub record
  updateAdminUser: async (data: { username: string; email?: string; password: string; recoveryCode: string }) => {
    if (isElectron) {
      // Uses the top-level `run` you exposed in preload (db:run)
      return window.electronAPI!.run(
        `
          UPDATE users SET 
            username = ?, 
            email = ?, 
            password_hash = ?, 
            recovery_code = ?,
            updated_at = ?
          WHERE id = 'admin-001'
        `,
        [
          data.username,
          data.email ?? null,
          // NOTE: in production, send a hash here instead of plaintext
          data.password,
          data.recoveryCode,
          new Date().toISOString(),
        ]
      );
    }
    // Browser fallback
    localStorage.setItem(
      'admin_user',
      JSON.stringify({
        id: 'admin-001',
        username: data.username,
        email: data.email ?? '',
        // DO NOT store plaintext in production; this is only to keep the web preview flowing
        password: data.password,
        recovery_code: data.recoveryCode,
        updated_at: new Date().toISOString(),
      })
    );
    return true;
  },
};

export default function FirstTimeSetupPage({ onComplete }: FirstTimeSetupPageProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [shopData, setShopData] = useState<ShopForm>({
    name: '',
    phone: '',
    email: '',
    address: '',
    currency: 'USD',
  });
  const [adminData, setAdminData] = useState<AdminForm>({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [recoveryToken, setRecoveryToken] = useState('');

  const steps = [
    { id: 1, name: 'Shop Information', icon: Store },
    { id: 2, name: 'Admin Account', icon: User },
    { id: 3, name: 'Security Setup', icon: Shield },
    { id: 4, name: 'Complete', icon: CheckCircle },
  ];

  const generateRecoveryToken = (): string => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 12; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const handleShopSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopData.name.trim()) {
      alert('Shop name is required');
      return;
    }
    setCurrentStep(2);
  };

  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!adminData.username.trim() || !adminData.password) {
      alert('Username and password are required');
      return;
    }

    if (adminData.password !== adminData.confirmPassword) {
      alert('Passwords do not match');
      return;
    }

    if (adminData.password.length < 6) {
      alert('Password must be at least 6 characters long');
      return;
    }

    const token = generateRecoveryToken();
    setRecoveryToken(token);
    setCurrentStep(3);
  };

  const completeSetup = async () => {
    try {
      setIsLoading(true);

      // 1) Update shop profile
      await api.updateShopProfile({
        id: 1,
        name: shopData.name,
        phone: shopData.phone || undefined,
        email: shopData.email || undefined,
        address: shopData.address || undefined,
        currency: shopData.currency,
        timezone: 'UTC',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      // 2) Update admin user (in Electron via SQL; in web via localStorage)
      await api.updateAdminUser({
        username: adminData.username,
        email: adminData.email || undefined,
        password: adminData.password,
        recoveryCode: recoveryToken,
      });

      // 3) Mark setup as complete
      await api.setSetting('first_time_setup_complete', 'true');

      setCurrentStep(4);

      // Show success UI then finish
      setTimeout(() => {
        onComplete();
      }, 1800);
    } catch (error: unknown) {
      console.error('Setup failed:', error);
      alert(`Setup failed: ${getErrorMessage(error)}`);
    } finally {
      setIsLoading(false);
    }
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <form onSubmit={handleShopSubmit} className="space-y-6">
            <div className="text-center mb-8">
              <Store className="h-16 w-16 text-blue-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Welcome to POS Manager
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Let's set up your shop information first
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Shop Name *
                </label>
                <input
                  type="text"
                  value={shopData.name}
                  onChange={(e) => setShopData({ ...shopData, name: e.target.value })}
                  className="input-field"
                  placeholder="Enter your shop name"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={shopData.phone}
                  onChange={(e) => setShopData({ ...shopData, phone: e.target.value })}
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
                  value={shopData.email}
                  onChange={(e) => setShopData({ ...shopData, email: e.target.value })}
                  className="input-field"
                  placeholder="Enter email address"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Currency
                </label>
                <select
                  value={shopData.currency}
                  onChange={(e) => setShopData({ ...shopData, currency: e.target.value })}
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
                  Address
                </label>
                <textarea
                  value={shopData.address}
                  onChange={(e) => setShopData({ ...shopData, address: e.target.value })}
                  className="input-field h-20 resize-none"
                  placeholder="Enter shop address"
                />
              </div>
            </div>

            <button type="submit" className="w-full btn-primary">
              Continue to Admin Setup
            </button>
          </form>
        );

      case 2:
        return (
          <form onSubmit={handleAdminSubmit} className="space-y-6">
            <div className="text-center mb-8">
              <User className="h-16 w-16 text-blue-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Create Admin Account
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Set up your administrator account
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Username *
                </label>
                <input
                  type="text"
                  value={adminData.username}
                  onChange={(e) => setAdminData({ ...adminData, username: e.target.value })}
                  className="input-field"
                  placeholder="Enter username"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  value={adminData.email}
                  onChange={(e) => setAdminData({ ...adminData, email: e.target.value })}
                  className="input-field"
                  placeholder="Enter email address"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Password *
                </label>
                <input
                  type="password"
                  value={adminData.password}
                  onChange={(e) => setAdminData({ ...adminData, password: e.target.value })}
                  className="input-field"
                  placeholder="Enter password (min 6 characters)"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  value={adminData.confirmPassword}
                  onChange={(e) => setAdminData({ ...adminData, confirmPassword: e.target.value })}
                  className="input-field"
                  placeholder="Confirm password"
                  required
                />
              </div>
            </div>

            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="flex-1 btn-secondary"
              >
                Back
              </button>
              <button type="submit" className="flex-1 btn-primary">
                Continue to Security
              </button>
            </div>
          </form>
        );

      case 3:
        return (
          <div className="space-y-6">
            <div className="text-center mb-8">
              <Shield className="h-16 w-16 text-blue-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Security Setup
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">
                Your recovery token has been generated
              </p>
            </div>

            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-6">
              <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-3">
                Important: Save Your Recovery Token
              </h3>
              <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border-2 border-dashed border-yellow-300 dark:border-yellow-600 mb-4">
                <p className="text-center text-2xl font-mono font-bold text-gray-900 dark:text-white">
                  {recoveryToken}
                </p>
              </div>
              <div className="space-y-2 text-sm text-yellow-700 dark:text-yellow-300">
                <p>• Write down this recovery token and keep it safe</p>
                <p>• You can use this token to reset your password if you forget it</p>
                <p>• The manufacturer code "MANU2024POS!" also works for password recovery</p>
                <p>• This token is unique to your account</p>
              </div>
            </div>

            <div className="flex space-x-3">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="flex-1 btn-secondary"
              >
                Back
              </button>
              <button
                onClick={completeSetup}
                disabled={isLoading}
                className="flex-1 btn-primary flex items-center justify-center"
              >
                {isLoading ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Setting up...
                  </>
                ) : (
                  'Complete Setup'
                )}
              </button>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="text-center space-y-6">
            <CheckCircle className="h-24 w-24 text-green-600 mx-auto" />
            <div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Setup Complete!
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                Your POS system is ready to use. You will be redirected shortly.
              </p>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
              <h3 className="font-semibold text-green-800 dark:text-green-200 mb-2">
                Quick Start Guide:
              </h3>
              <div className="text-sm text-green-700 dark:text-green-300 space-y-1">
                <p>• Use F1 to access Point of Sale</p>
                <p>• Add products in Inventory (F4)</p>
                <p>• Manage customers (F3)</p>
                <p>• View reports (F9)</p>
                <p>• Access settings (F12)</p>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Progress Steps */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isActive = currentStep === step.id;
              const isCompleted = currentStep > step.id;

              return (
                <div key={step.id} className="flex items-center">
                  <div
                    className={`flex items-center justify-center w-10 h-10 rounded-full border-2 ${
                      isCompleted
                        ? 'bg-green-600 border-green-600 text-white'
                        : isActive
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-gray-300 text-gray-400 dark:bg-gray-800 dark:border-gray-600'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`ml-2 text-sm font-medium ${
                      isActive
                        ? 'text-blue-600 dark:text-blue-400'
                        : isCompleted
                        ? 'text-green-600 dark:text-green-400'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {step.name}
                  </span>
                  {index < steps.length - 1 && (
                    <div
                      className={`w-12 h-0.5 mx-4 ${
                        isCompleted ? 'bg-green-600' : 'bg-gray-300 dark:bg-gray-600'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Content */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
          {renderStepContent()}
        </div>
      </div>
    </div>
  );
}
