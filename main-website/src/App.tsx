import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { AuthProvider, useAdminAuth } from './contexts/AuthContext';
import { useAdminRealtime } from './hooks/useRealtimeSync';
import { LandingPage } from './pages/LandingPage';
import { ManagerLoginPage } from './pages/ManagerLoginPage';
import { ManagerSignupPage } from './pages/ManagerSignupPage';
import { ManagerStatusPage } from './pages/ManagerStatusPage';
import { SuperAdminLoginPage } from './pages/SuperAdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminComplaintsPage } from './pages/admin/AdminComplaintsPage';
import { AdminResidentsPage } from './pages/admin/AdminResidentsPage';
import { AdminResidentPreviewPage } from './pages/admin/AdminResidentPreviewPage';
import { AdminMaintenanceCalendarPage } from './pages/admin/AdminMaintenanceCalendarPage';
import { AdminApartmentsPage } from './pages/admin/AdminApartmentsPage';
import { AdminAnnouncementsPage } from './pages/admin/AdminAnnouncementsPage';
import { SuperAdminDashboardPage } from './pages/super-admin/SuperAdminDashboardPage';
import { SuperAdminManagersPage } from './pages/super-admin/SuperAdminManagersPage';
import { SuperAdminApartmentsPage } from './pages/super-admin/SuperAdminApartmentsPage';
import { SuperAdminProvidersPage } from './pages/super-admin/SuperAdminProvidersPage';
import { SuperAdminAuditLogPage } from './pages/super-admin/SuperAdminAuditLogPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

const LoadingScreen: React.FC = () => (
  <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center gap-4">
    <CivicSoluLogo size="lg" />
    <div className="w-8 h-8 border-2 border-[#087F82] border-t-transparent rounded-full animate-spin" />
  </div>
);

const AppRoutes: React.FC = () => {
  const { user, loading } = useAdminAuth();
  useAdminRealtime(user);

  const requireManager = (element: React.ReactElement) => {
    if (loading) return <LoadingScreen />;
    if (!user) return <Navigate to="/manager/login" replace />;
    if (user.role === 'super_admin') return <Navigate to="/super-admin/dashboard" replace />;
    if (user.role !== 'apartment_manager') return <Navigate to="/manager/login" replace />;
    if (user.manager_approval_status !== 'approved' || !user.apartment?.is_active) {
      return <Navigate to="/manager/status" replace />;
    }
    return element;
  };

  const requireManagerStatusScreen = (element: React.ReactElement) => {
    if (loading) return <LoadingScreen />;
    if (!user) return <Navigate to="/manager/login" replace />;
    if (user.role === 'super_admin') return <Navigate to="/super-admin/dashboard" replace />;
    if (user.manager_approval_status === 'approved' && user.apartment?.is_active) {
      return <Navigate to="/manager/dashboard" replace />;
    }
    return element;
  };

  const requireSuperAdmin = (element: React.ReactElement) => {
    if (loading) return <LoadingScreen />;
    if (!user) return <Navigate to="/super-admin/login" replace />;
    if (user.role === 'apartment_manager') return <Navigate to="/manager/dashboard" replace />;
    if (user.role !== 'super_admin') return <Navigate to="/super-admin/login" replace />;
    return element;
  };

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      {/* Apartment Manager Auth & Status */}
      <Route
        path="/manager/login"
        element={
          user?.role === 'apartment_manager' ? (
            user.manager_approval_status === 'approved' && user.apartment?.is_active ? (
              <Navigate to="/manager/dashboard" replace />
            ) : (
              <Navigate to="/manager/status" replace />
            )
          ) : user?.role === 'super_admin' ? (
            <Navigate to="/super-admin/dashboard" replace />
          ) : (
            <ManagerLoginPage />
          )
        }
      />
      <Route path="/manager/signup" element={<ManagerSignupPage />} />
      <Route path="/manager/status" element={requireManagerStatusScreen(<ManagerStatusPage />)} />

      {/* Apartment Manager Console */}
      <Route path="/manager/dashboard" element={requireManager(<AdminDashboardPage />)} />
      <Route path="/manager/complaints" element={requireManager(<AdminComplaintsPage />)} />
      <Route path="/manager/maintenance" element={requireManager(<AdminMaintenanceCalendarPage />)} />
      <Route path="/manager/residents" element={requireManager(<AdminResidentsPage />)} />
      <Route path="/manager/residents/preview" element={requireManager(<AdminResidentPreviewPage />)} />
      <Route path="/manager/residents/preview/:id" element={requireManager(<AdminResidentPreviewPage />)} />
      <Route path="/manager/apartments" element={requireManager(<AdminApartmentsPage />)} />
      <Route path="/manager/announcements" element={requireManager(<AdminAnnouncementsPage />)} />

      {/* Legacy /admin/* URL redirects */}
      <Route path="/admin/login" element={<Navigate to="/manager/login" replace />} />
      <Route path="/admin/dashboard" element={<Navigate to="/manager/dashboard" replace />} />
      <Route path="/admin/complaints" element={<Navigate to="/manager/complaints" replace />} />
      <Route path="/admin/maintenance" element={<Navigate to="/manager/maintenance" replace />} />
      <Route path="/admin/residents" element={<Navigate to="/manager/residents" replace />} />
      <Route path="/admin/residents/previw" element={<Navigate to="/manager/residents/preview" replace />} />
      <Route path="/admin/residents/previw/:id" element={<Navigate to="/manager/residents/preview" replace />} />
      <Route path="/admin/apartments" element={<Navigate to="/manager/apartments" replace />} />
      <Route path="/admin/announcements" element={<Navigate to="/manager/announcements" replace />} />

      {/* Super Admin Auth & Console */}
      <Route
        path="/super-admin/login"
        element={
          user?.role === 'super_admin' ? (
            <Navigate to="/super-admin/dashboard" replace />
          ) : (
            <SuperAdminLoginPage />
          )
        }
      />
      <Route path="/super-admin/dashboard" element={requireSuperAdmin(<SuperAdminDashboardPage />)} />
      <Route path="/super-admin/managers" element={requireSuperAdmin(<SuperAdminManagersPage />)} />
      <Route path="/super-admin/apartments" element={requireSuperAdmin(<SuperAdminApartmentsPage />)} />
      <Route path="/super-admin/providers" element={requireSuperAdmin(<SuperAdminProvidersPage />)} />
      <Route path="/super-admin/audit-logs" element={requireSuperAdmin(<SuperAdminAuditLogPage />)} />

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
