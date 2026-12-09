import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Bell,
  ClipboardList,
  Home,
  PlusCircle,
  Radio,
  User,
} from 'lucide-react';
import { OfflineBanner } from '@shared/components/StateViews';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  badge?: number;
}

export const MobileLayout: React.FC<{
  title?: string;
  unreadCount?: number;
  children: React.ReactNode;
}> = ({ title, unreadCount = 0, children }) => {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const online = useOnlineStatus();

  const residentNav: NavItem[] = [
    { to: '/resident/home', label: t('navHome'), Icon: Home },
    { to: '/resident/complaints', label: t('navComplaints'), Icon: ClipboardList },
    { to: '/resident/report', label: t('navReport'), Icon: PlusCircle },
    { to: '/resident/notifications', label: t('navAlerts'), Icon: Bell, badge: unreadCount },
    { to: '/resident/profile', label: t('navProfile'), Icon: User },
  ];

  const providerNav: NavItem[] = [
    { to: '/provider/home', label: t('navHome'), Icon: Home },
    { to: '/provider/requests', label: t('navRequests'), Icon: Radio },
    { to: '/provider/tasks', label: t('navMyTasks'), Icon: ClipboardList },
    { to: '/provider/notifications', label: t('navAlerts'), Icon: Bell, badge: unreadCount },
    { to: '/provider/profile', label: t('navProfile'), Icon: User },
  ];

  const navItems = user?.role === 'service_provider' ? providerNav : residentNav;
  const notifRoute =
    user?.role === 'service_provider' ? '/provider/notifications' : '/resident/notifications';

  return (
    <div className="min-h-screen flex flex-col max-w-[420px] mx-auto px-4 pt-6 pb-28 gap-3 safe-top safe-bottom g-app">
      <OfflineBanner online={online} />

      {/* Top Glass Header matching HTML template (.g.top) */}
      <header className="g-panel px-4 py-3 sticky top-3 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="font-display text-[20px] font-medium tracking-[-0.3px] text-[#F4FBEA]">
              Civic<span className="text-[#B7F26B]">Solu</span>
            </span>
            {user && (
              <p className="text-[11px] text-[#D5E3C2] truncate max-w-[210px]">
                {user.apartment.name}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate(notifRoute)}
            aria-label={t('notificationsTitle')}
            className="relative w-9 h-9 rounded-full grid place-items-center bg-white/15 border border-white/35 text-[#F4FBEA] hover:bg-white/25 transition-colors shrink-0"
          >
            <Bell className="w-[18px] h-[18px]" aria-hidden />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FFE27A] text-[#2B2200] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>

        {title && (
          <h1 className="mt-2 pt-2 border-t border-white/20 text-[18px] font-medium text-[#F4FBEA] tracking-tight">
            {title}
          </h1>
        )}
      </header>

      <main className="flex-1 flex flex-col gap-3">{children}</main>

      {/* Floating Glass Pill Bottom Nav (.g.nav) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[404px] z-30 g-pill-nav px-2 py-1.5 safe-bottom"
      >
        <div className="grid grid-cols-5 gap-1">
          {navItems.map(({ to, label, Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center min-h-[46px] py-1 px-1 rounded-full text-[10px] font-medium transition-colors ${
                  isActive
                    ? 'bg-white/20 text-[#F4FBEA] font-semibold'
                    : 'text-[#D5E3C2] hover:bg-white/10 hover:text-[#F4FBEA]'
                }`
              }
            >
              <div className="relative">
                <Icon className="w-[18px] h-[18px]" aria-hidden />
                {badge !== undefined && badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#FFE27A] text-[#2B2200] text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <span className="mt-0.5 truncate max-w-full">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
