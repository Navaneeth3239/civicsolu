import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Users,
  X,
} from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { OfflineBanner } from '@shared/components/StateViews';
import { useAdminAuth } from '../contexts/AuthContext';
import { adminApi } from '../lib/api';

const NAV_ITEMS = [
  { to: '/manager/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/manager/complaints', label: 'Complaints', Icon: ClipboardList },
  { to: '/manager/maintenance', label: 'Maintenance Calendar', Icon: Calendar },
  { to: '/manager/residents', label: 'Residents', Icon: Users },
  { to: '/manager/apartments', label: 'Blocks & Units', Icon: Building2 },
  { to: '/manager/announcements', label: 'Announcements', Icon: Megaphone },
];

export const AdminLayout: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => {
  const { user, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [online, setOnline] = React.useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  React.useEffect(() => {
    const on = () => {
      setOnline(true);
      void queryClient.invalidateQueries();
    };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [queryClient]);

  const notifQuery = useQuery({
    queryKey: ['admin', 'notifications'],
    queryFn: () => adminApi.getNotifications(),
    enabled: Boolean(user),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => adminApi.markNotificationRead(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] }),
  });

  const unreadCount = (notifQuery.data?.items ?? []).filter((n) => !n.is_read).length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickSearch.trim()) {
      navigate(`/manager/complaints?search=${encodeURIComponent(quickSearch.trim())}`);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/manager/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#14243A] text-white">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
        {!collapsed ? (
          <CivicSoluLogo variant="light" size="sm" />
        ) : (
          <span className="font-bold text-lg text-[#5EEAD4] mx-auto">CS</span>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex w-8 h-8 items-center justify-center rounded-[8px] text-slate-300 hover:bg-white/10"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Apartment Manager console navigation">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 min-h-[44px] px-3 rounded-[10px] text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#087F82] text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="w-5 h-5 shrink-0" aria-hidden />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 min-h-[44px] px-3 rounded-[10px] text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="w-5 h-5 shrink-0" aria-hidden />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full relative z-10">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-900/50"
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <OfflineBanner online={online} />
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border border-slate-200 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-bold text-[#14243A] truncate">{title}</h1>
              {user?.apartment && (
                <p className="text-xs text-slate-500 truncate">
                  Apartment Manager · {user.apartment.name}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <form onSubmit={handleSearchSubmit} className="hidden md:block relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden
              />
              <input
                type="search"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search complaints..."
                aria-label="Quick search complaints"
                className="w-56 lg:w-64 min-h-[40px] pl-9 pr-3 py-1.5 rounded-[10px] border border-slate-300 bg-slate-50 text-sm focus:bg-white focus:border-[#087F82] focus:outline-none"
              />
            </form>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#087F82] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-[14px] shadow-lg z-40 p-3 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Close notifications"
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-1.5">
                    {!notifQuery.data?.items.length ? (
                      <p className="text-xs text-slate-500 p-3 text-center">No notifications.</p>
                    ) : (
                      notifQuery.data.items.slice(0, 6).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (!n.is_read) markRead.mutate(n.id);
                            setNotifOpen(false);
                            if (n.complaint_id) {
                              navigate(`/admin/complaints?highlight=${n.complaint_id}`);
                            }
                          }}
                          className={`w-full text-left p-2.5 rounded-[10px] border text-xs space-y-0.5 ${
                            n.is_read
                              ? 'bg-white border-slate-100'
                              : 'bg-[#E6F4F4]/60 border-[#087F82]/30'
                          }`}
                        >
                          <div className="font-semibold text-[#14243A]">{n.title}</div>
                          <div className="text-slate-600">{n.message}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {user && (
              <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200">
                <div className="w-9 h-9 rounded-full bg-[#14243A] text-white text-xs font-bold flex items-center justify-center">
                  {user.full_name
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="text-xs leading-tight">
                  <div className="font-semibold text-[#14243A]">{user.full_name}</div>
                  <div className="text-slate-500">Administrator</div>
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">{children}</main>
      </div>
    </div>
  );
};
