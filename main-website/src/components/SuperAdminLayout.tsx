import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { useAdminAuth } from '../contexts/AuthContext';

const SUPER_NAV_ITEMS = [
  { to: '/super-admin/dashboard', label: 'Overview', Icon: LayoutDashboard },
  { to: '/super-admin/managers', label: 'Apartment Managers', Icon: ClipboardCheck },
  { to: '/super-admin/apartments', label: 'Apartments & Categories', Icon: Building2 },
  { to: '/super-admin/providers', label: 'All Service Providers', Icon: Wrench },
  { to: '/super-admin/audit-logs', label: 'Audit Log', Icon: ScrollText },
];

export const SuperAdminLayout: React.FC<{
  title: string;
  children: React.ReactNode;
}> = ({ title, children }) => {
  const { user, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/super-admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col bg-[#14243A] text-white shrink-0 sticky top-0 h-screen">
        <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
          <CivicSoluLogo variant="light" size="sm" />
        </div>

        <div className="px-4 py-3 border-b border-white/10">
          <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-teal-300 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden />
            Super Admin Console
          </div>
          <p className="text-xs text-slate-300 truncate mt-1">{user?.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Super Admin navigation">
          {SUPER_NAV_ITEMS.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#087F82] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-[10px] border border-slate-200 text-slate-700"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <h1 className="text-lg font-bold text-[#14243A] truncate">{title}</h1>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-[8px] bg-[#E6F4F4] text-[#087F82]">
            Platform Oversight
          </span>
        </header>

        {mobileMenuOpen && (
          <nav className="lg:hidden bg-[#14243A] text-white p-3 space-y-1">
            {SUPER_NAV_ITEMS.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium ${
                    isActive ? 'bg-[#087F82] text-white' : 'text-slate-300'
                  }`
                }
              >
                <Icon className="w-4 h-4" aria-hidden />
                <span>{label}</span>
              </NavLink>
            ))}
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium text-red-300"
            >
              <LogOut className="w-4 h-4" aria-hidden />
              <span>Sign Out</span>
            </button>
          </nav>
        )}

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
