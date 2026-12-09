import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { AuthProvider, useAdminAuth } from './contexts/AuthContext';
import { useAdminRealtime } from './hooks/useRealtimeSync';
import { LandingPage } from './pages/LandingPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminResidentsPage } from './pages/admin/AdminResidentsPage';
import { AdminResidentPreviewPage } from './pages/admin/AdminResidentPreviewPage';
import { AdminProvidersPage } from './pages/admin/AdminProvidersPage';
import { AdminProviderPreviewPage } from './pages/admin/AdminProviderPreviewPage';
import { AdminMaintenanceCalendarPage } from './pages/admin/AdminMaintenanceCalendarPage';
import { AdminApartmentsPage } from './pages/admin/AdminApartmentsPage';
import { AdminAnnouncementsPage } from './pages/admin/AdminAnnouncementsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

const AppRoutes: React.FC = () => {
  const { user, loading } = useAdminAuth();
  useAdminRealtime(user);

  const requireAdmin = (element: React.ReactElement) => {
    if (loading) {
      return (
        <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center gap-4">
          <CivicSoluLogo size="lg" />
          <div className="w-8 h-8 border-2 border-[#087F82] border-t-transparent rounded-full animate-spin" />
        </div>
      );
    }
    if (!user) return <Navigate to="/admin/login" replace />;
    return element;
  };

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/admin/login"
        element={user ? <Navigate to="/admin/dashboard" replace /> : <AdminLoginPage />}
      />
      <Route path="/admin/dashboard" element={requireAdmin(<AdminDashboardPage />)} />
      <Route path="/admin/complaints" element={requireAdmin(<AdminComplaintsPage />)} />
      <Route path="/admin/maintenance" element={requireAdmin(<AdminMaintenanceCalendarPage />)} />
      <Route path="/admin/residents" element={requireAdmin(<AdminResidentsPage />)} />
      <Route path="/admin/residents/previw" element={requireAdmin(<AdminResidentPreviewPage />)} />
      <Route path="/admin/residents/previw/:id" element={requireAdmin(<AdminResidentPreviewPage />)} />
      <Route path="/admin/providers" element={requireAdmin(<AdminProvidersPage />)} />
      <Route path="/admin/providers/previw" element={requireAdmin(<AdminProviderPreviewPage />)} />
      <Route path="/admin/providers/previw/:id" element={requireAdmin(<AdminProviderPreviewPage />)} />
      <Route path="/admin/apartments" element={requireAdmin(<AdminApartmentsPage />)} />
      <Route path="/admin/announcements" element={requireAdmin(<AdminAnnouncementsPage />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
