import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, ShieldCheck, Wrench } from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export const RoleSelectPage: React.FC = () => {
  const navigate = useNavigate();
  const { authError, clearAuthError } = useAuth();

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col justify-between max-w-md mx-auto px-5 py-8 safe-top safe-bottom border-x border-slate-200/70">
      <div className="space-y-6">
        <div className="pt-2">
          <CivicSoluLogo size="lg" showTagline />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-[#14243A] tracking-tight">
            Apartment maintenance, coordinated cleanly.
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Choose your sign-in portal to report maintenance issues or accept and complete assigned
            service requests.
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div
            role="alert"
            className="bg-amber-50 border border-amber-200 rounded-[12px] p-3.5 text-xs text-amber-900"
          >
            <strong>Setup required:</strong> Configure <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> in <code>mobile-app/.env</code> to enable sign-in.
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-[12px] p-3.5 text-sm text-red-800 flex items-start justify-between gap-3"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-xs font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/login/resident')}
            className="w-full text-left bg-white hover:bg-slate-50 border border-slate-200 hover:border-[#087F82] rounded-[14px] p-5 shadow-sm transition-colors flex items-center gap-4 min-h-[88px]"
          >
            <div className="w-12 h-12 rounded-[12px] bg-[#E6F4F4] text-[#087F82] flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base font-bold text-[#14243A]">Resident Login</div>
              <p className="text-xs text-slate-600 mt-0.5">
                Submit apartment complaints, attach photos, and track live resolution progress.
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 shrink-0" aria-hidden />
          </button>

          <button
            type="button"
            onClick={() => navigate('/login/provider')}
            className="w-full text-left bg-white hover:bg-slate-50 border border-slate-200 hover:border-[#14243A] rounded-[14px] p-5 shadow-sm transition-colors flex items-center gap-4 min-h-[88px]"
          >
            <div className="w-12 h-12 rounded-[12px] bg-[#14243A] text-white flex items-center justify-center shrink-0">
              <Wrench className="w-6 h-6" aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base font-bold text-[#14243A]">Service Provider Login</div>
              <p className="text-xs text-slate-600 mt-0.5">
                Discover eligible requests, claim jobs exclusively, and log completion updates.
              </p>
            </div>
            <ArrowRight className="w-5 h-5 text-slate-400 shrink-0" aria-hidden />
          </button>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={() => navigate('/signup/provider')}
              className="inline-flex items-center gap-1 min-h-[44px] px-3 text-xs font-semibold text-[#087F82] hover:underline"
            >
              New Service Provider? Register for approval
              <ArrowRight className="w-3.5 h-3.5" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <footer className="pt-8 text-xs text-slate-500 flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-[#087F82] shrink-0 mt-0.5" aria-hidden />
        <span>
          Access is verified by apartment management. Portal selection is strictly checked against
          your server-assigned role.
        </span>
      </footer>
    </div>
  );
};
