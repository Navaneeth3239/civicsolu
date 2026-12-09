import React from 'react';
import { NavLink } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  Bell,
  ClipboardList,
  Home,
  PlusCircle,
  Radio,
  User,
} from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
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

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col max-w-md mx-auto border-x border-slate-200/70 shadow-sm">
      <OfflineBanner online={online} />
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 safe-top">
        <div className="flex items-center justify-between gap-2">
          <CivicSoluLogo size="sm" />
          {user && (
            <span className="text-xs font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded-[10px] px-2.5 py-1 truncate max-w-[170px]">
              {user.apartment.name}
            </span>
          )}
        </div>
        {title && (
          <h1 className="mt-2 text-lg font-bold text-[#14243A] tracking-tight">{title}</h1>
        )}
      </header>

      <main className="flex-1 px-4 py-4 pb-24 space-y-4">{children}</main>

      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-white border-t border-slate-200 safe-bottom"
      >
        <div className="grid grid-cols-5">
          {navItems.map(({ to, label, Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center min-h-[56px] py-1.5 px-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[#087F82] font-semibold' : 'text-slate-500 hover:text-[#14243A]'
                }`
              }
            >
              <div className="relative">
                <Icon className="w-5 h-5" aria-hidden />
                {badge !== undefined && badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#087F82] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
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
