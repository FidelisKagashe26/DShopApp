import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { useTheme } from './contexts/ThemeContext';
import { useState } from 'react';

// Pages
import LoginPage from './pages/LoginPage';
import FirstTimeSetupPage from './pages/FirstTimeSetupPage';
import DashboardPage from './pages/DashboardPage';
import PosPage from './pages/PosPage';
import CustomersPage from './pages/CustomersPage';
import InventoryPage from './pages/InventoryPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';

// Components
import Layout from './components/Layout';
import LoadingSpinner from './components/LoadingSpinner';

// Keyboard shortcuts handler
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

function App() {
  const { isAuthenticated } = useAuth();
  const { theme } = useTheme();
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState<boolean | null>(null);
  const [isCheckingSetup, setIsCheckingSetup] = useState(true);

  // Apply theme to document
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Check if first time setup is needed
  useEffect(() => {
    const checkFirstTimeSetup = async () => {
      try {
        const setupComplete = await window.electronAPI?.settings.get('first_time_setup_complete');
        setIsFirstTimeSetup(setupComplete !== 'true');
      } catch (error) {
        console.error('Failed to check setup status:', error);
        setIsFirstTimeSetup(true); // Default to showing setup
      } finally {
        setIsCheckingSetup(false);
      }
    };

    checkFirstTimeSetup();
  }, []);

  // Setup keyboard shortcuts
  useKeyboardShortcuts();

  // Show loading while checking setup status
  if (isCheckingSetup) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Show first time setup
  if (isFirstTimeSetup) {
    return (
      <FirstTimeSetupPage 
        onComplete={() => {
          setIsFirstTimeSetup(false);
          window.location.reload(); // Refresh to load new settings
        }} 
      />
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/pos" element={<PosPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;