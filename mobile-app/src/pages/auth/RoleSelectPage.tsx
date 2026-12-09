import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Globe, ShieldCheck, Wrench } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { LANGUAGE_META } from '../../i18n/translations';

export const RoleSelectPage: React.FC = () => {
  const navigate = useNavigate();
  const { authError, clearAuthError } = useAuth();
  const { language, setLanguage, t } = useI18n();

  return (
    <div className="min-h-screen flex flex-col justify-between max-w-[420px] mx-auto px-4 py-6 gap-3 safe-top safe-bottom g-app">
      <div className="flex flex-col gap-3">
        {/* Top Glass Header */}
        <header className="g-panel px-4 py-3 flex items-center justify-between gap-2">
          <span className="font-display text-[20px] font-medium tracking-[-0.3px] text-[#F4FBEA]">
            Civic<span className="text-[#B7F26B]">Solu</span>
          </span>
          <div className="inline-flex items-center gap-1 bg-white/15 border border-white/30 rounded-full p-1">
            <Globe className="w-3.5 h-3.5 text-[#B7F26B] ml-1.5" aria-hidden />
            {LANGUAGE_META.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${
                  language === lang.code
                    ? 'bg-[#FFE27A] text-[#2B2200]'
                    : 'text-[#D5E3C2] hover:text-[#F4FBEA]'
                }`}
              >
                {lang.code.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        {/* Glass Poster Hero */}
        <section className="g-panel p-5 space-y-2">
          <h1 className="text-[26px] font-medium leading-[1.15] text-[#F4FBEA]">
            {t('appTaglineTitle')}
          </h1>
          <p className="text-sm text-[#D5E3C2] leading-relaxed">{t('appTaglineDesc')}</p>
        </section>

        {!isSupabaseConfigured && (
          <div role="alert" className="g-card p-3.5 text-xs text-[#FFE27A]">
            <strong>Setup required:</strong> Configure <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> in <code>mobile-app/.env</code>.
          </div>
        )}

        {authError && (
          <div
            role="alert"
            className="g-card bg-red-500/20 border-red-300/50 p-3.5 text-sm text-red-100 flex items-start justify-between gap-3"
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

        {/* Role Portals */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => navigate('/login/resident')}
            className="g-card w-full text-left p-4 hover:bg-white/15 transition-colors flex items-center gap-3.5 min-h-[84px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#B7F26B]/20 border border-[#B7F26B]/40 text-[#B7F26B] flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base font-medium text-[#F4FBEA] font-display">
                {t('residentLogin')}
              </div>
              <p className="text-xs text-[#D5E3C2] mt-0.5">{t('residentLoginDesc')}</p>
            </div>
            <ArrowRight className="w-5 h-5 text-[#FFE27A] shrink-0" aria-hidden />
          </button>

          <button
            type="button"
            onClick={() => navigate('/login/provider')}
            className="g-card w-full text-left p-4 hover:bg-white/15 transition-colors flex items-center gap-3.5 min-h-[84px]"
          >
            <div className="w-11 h-11 rounded-2xl bg-[#FFE27A]/20 border border-[#FFE27A]/45 text-[#FFE27A] flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" aria-hidden />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base font-medium text-[#F4FBEA] font-display">
                {t('providerLogin')}
              </div>
              <p className="text-xs text-[#D5E3C2] mt-0.5">{t('providerLoginDesc')}</p>
            </div>
            <ArrowRight className="w-5 h-5 text-[#FFE27A] shrink-0" aria-hidden />
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => navigate('/signup/provider')}
              className="g-btn-secondary inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 text-xs font-medium"
            >
              {t('newProviderSignup')}
              <ArrowRight className="w-3.5 h-3.5 text-[#B7F26B]" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <footer className="g-card px-4 py-3 text-xs text-[#D5E3C2] flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-[#B7F26B] shrink-0 mt-0.5" aria-hidden />
        <span>{t('roleFooterNote')}</span>
      </footer>
    </div>
  );
};
