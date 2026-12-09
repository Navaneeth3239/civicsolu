import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import type { AppRole } from '@shared/types/api';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { I18nProvider } from './contexts/I18nContext';
import { usePushNotifications } from './hooks/usePushNotifications';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { mobileApi } from './lib/api';
import { RoleSelectPage } from './pages/auth/RoleSelectPage';
import { PortalLoginPage } from './pages/auth/PortalLoginPage';
import { ProviderSignupPage } from './pages/auth/ProviderSignupPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResidentHomePage } from './pages/resident/ResidentHomePage';
import { ResidentReportPage } from './pages/resident/ResidentReportPage';
import { ResidentComplaintsPage } from './pages/resident/ResidentComplaintsPage';
import { ResidentComplaintDetailPage } from './pages/resident/ResidentComplaintDetailPage';
import { ProviderHomePage } from './pages/provider/ProviderHomePage';
import { ProviderRequestsPage } from './pages/provider/ProviderRequestsPage';
import { ProviderTasksPage } from './pages/provider/ProviderTasksPage';
import { ProviderTaskDetailPage } from './pages/provider/ProviderTaskDetailPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { AnnouncementsPage } from './pages/shared/AnnouncementsPage';
import { MaintenanceCalendarPage } from './pages/shared/MaintenanceCalendarPage';
import { ProfilePage } from './pages/shared/ProfilePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

const SplashScreen: React.FC = () => (
  <div className="min-h-screen flex flex-col items-center justify-center max-w-[420px] mx-auto px-4 gap-4 g-app">
    <div className="g-panel p-8 flex flex-col items-center gap-4 w-full text-center">
      <CivicSoluLogo variant="light" size="lg" showTagline />
      <div className="w-8 h-8 border-2 border-[#B7F26B] border-t-transparent rounded-full animate-spin" />
    </div>
  </div>
);

const AuthenticatedApp: React.FC = () => {
  const { user, loading } = useAuth();
  useRealtimeSync(user);

  const notifQuery = useQuery({
    queryKey: ['notifications', 'badge'],
    queryFn: () => mobileApi.getNotifications(),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });
  const notifications = notifQuery.data?.items ?? [];
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const { permission: pushPermission, requestPushAccess } = usePushNotifications(user, notifications);

  if (loading) {
    return <SplashScreen />;
  }

  const requireRole = (role: AppRole, element: React.ReactElement) => {
    if (!user) return <Navigate to="/role-select" replace />;
    if (user.role !== role) {
      return <Navigate to={user.role === 'resident' ? '/resident/home' : '/provider/home'} replace />;
    }
    return element;
  };

  const defaultRoute = user
    ? user.role === 'resident'
      ? '/resident/home'
      : '/provider/home'
    : '/role-select';

  return (
    <Routes>
      <Route path="/" element={<Navigate to={defaultRoute} replace />} />
      <Route
        path="/role-select"
        element={user ? <Navigate to={defaultRoute} replace /> : <RoleSelectPage />}
      />
      <Route
        path="/login/resident"
        element={user ? <Navigate to={defaultRoute} replace /> : <PortalLoginPage role="resident" />}
      />
      <Route
        path="/login/provider"
        element={
          user ? <Navigate to={defaultRoute} replace /> : <PortalLoginPage role="service_provider" />
        }
      />
      <Route
        path="/signup/provider"
        element={user ? <Navigate to={defaultRoute} replace /> : <ProviderSignupPage />}
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Resident Role Routes */}
      <Route
        path="/resident/home"
        element={requireRole('resident', <ResidentHomePage unreadCount={unreadCount} />)}
      />
      <Route
        path="/resident/report"
        element={requireRole('resident', <ResidentReportPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/resident/complaints"
        element={requireRole('resident', <ResidentComplaintsPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/resident/complaints/:id"
        element={requireRole('resident', <ResidentComplaintDetailPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/resident/notifications"
        element={requireRole('resident', <NotificationsPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/resident/announcements"
        element={requireRole('resident', <AnnouncementsPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/resident/calendar"
        element={requireRole('resident', <MaintenanceCalendarPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/resident/profile"
        element={requireRole(
          'resident',
          <ProfilePage
            unreadCount={unreadCount}
            pushPermission={pushPermission}
            onEnablePush={requestPushAccess}
          />,
        )}
      />

      {/* Service Provider Role Routes */}
      <Route
        path="/provider/home"
        element={requireRole(
          'service_provider',
          <ProviderHomePage
            unreadCount={unreadCount}
            pushPermission={pushPermission}
            onEnablePush={requestPushAccess}
          />,
        )}
      />
      <Route
        path="/provider/requests"
        element={requireRole('service_provider', <ProviderRequestsPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/provider/tasks"
        element={requireRole('service_provider', <ProviderTasksPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/provider/tasks/:id"
        element={requireRole('service_provider', <ProviderTaskDetailPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/provider/notifications"
        element={requireRole('service_provider', <NotificationsPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/provider/calendar"
        element={requireRole('service_provider', <MaintenanceCalendarPage unreadCount={unreadCount} />)}
      />
      <Route
        path="/provider/profile"
        element={requireRole(
          'service_provider',
          <ProfilePage
            unreadCount={unreadCount}
            pushPermission={pushPermission}
            onEnablePush={requestPushAccess}
          />,
        )}
      />

      <Route path="*" element={<Navigate to={defaultRoute} replace />} />
    </Routes>
  );
};

export const App: React.FC = () => (
  <I18nProvider>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AuthenticatedApp />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  </I18nProvider>
);

export default App;
