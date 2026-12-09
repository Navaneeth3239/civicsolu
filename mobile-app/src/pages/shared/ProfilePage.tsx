import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BellRing,
  Building2,
  Calendar,
  Check,
  Globe,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { ActionButton } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import type { PushPermissionState } from '../../hooks/usePushNotifications';
import { LANGUAGE_META } from '../../i18n/translations';

export const ProfilePage: React.FC<{
  unreadCount: number;
  pushPermission?: PushPermissionState;
  onEnablePush?: () => Promise<void>;
}> = ({ unreadCount, pushPermission = 'prompt', onEnablePush }) => {
  const { user, signOut } = useAuth();
  const { language, setLanguage, t } = useI18n();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [langModalOpen, setLangModalOpen] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    navigate('/role-select', { replace: true });
  };

  if (!user) return null;

  const currentLangMeta = LANGUAGE_META.find((l) => l.code === language) ?? LANGUAGE_META[0];
  const calendarPath =
    user.role === 'service_provider' ? '/provider/calendar' : '/resident/calendar';

  return (
    <MobileLayout title={t('profileTitle')} unreadCount={unreadCount}>
      <section className="g-panel p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-medium text-[#F4FBEA]">{user.full_name}</h2>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B7F26B]">
              {user.role === 'resident' ? t('verifiedResident') : t('approvedProvider')}
            </p>
          </div>
          <ShieldCheck className="w-6 h-6 text-[#B7F26B]" aria-hidden />
        </div>

        <dl className="space-y-2.5 pt-2 border-t border-white/20 text-sm">
          <div className="flex items-center gap-2.5 text-[#F4FBEA]">
            <Mail className="w-4 h-4 text-[#B7F26B] shrink-0" aria-hidden />
            <dd className="truncate">{user.email}</dd>
          </div>
          {user.phone && (
            <div className="flex items-center gap-2.5 text-[#F4FBEA]">
              <Phone className="w-4 h-4 text-[#B7F26B] shrink-0" aria-hidden />
              <dd>{user.phone}</dd>
            </div>
          )}
          <div className="flex items-center gap-2.5 text-[#D5E3C2]">
            <Building2 className="w-4 h-4 text-[#FFE27A] shrink-0" aria-hidden />
            <dd>
              {user.apartment.name}
              {user.unit ? ` · ${user.unit.block_name}, Unit ${user.unit.unit_number}` : ''}
            </dd>
          </div>
        </dl>

        {user.role === 'service_provider' && (
          <div className="pt-2 border-t border-white/20 space-y-3">
            <div className="flex items-center justify-between bg-white/10 border border-white/25 rounded-[14px] px-3 py-2.5">
              <span className="text-xs font-semibold text-[#D5E3C2]">{t('serviceRatingLabel')}</span>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FFE27A] tabular-nums">
                <Star className="w-4 h-4 fill-[#FFE27A] text-[#FFE27A]" aria-hidden />
                {user.average_rating ? `${user.average_rating.toFixed(1)} / 5` : 'No ratings yet'}
                {user.rating_count ? (
                  <span className="text-xs font-normal text-[#D5E3C2]">({user.rating_count})</span>
                ) : null}
              </span>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#D5E3C2]">
                {t('authorizedCategoriesLabel')}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {user.eligible_categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="text-xs font-medium bg-white/15 border border-white/25 rounded-full px-3 py-1 text-[#F4FBEA]"
                  >
                    {cat.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Language Editor, Push Alerts & Calendar Card */}
      <section className="g-panel p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#B7F26B]/20 border border-[#B7F26B]/40 text-[#B7F26B] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" aria-hidden />
            </div>
            <div>
              <p className="text-xs font-medium text-[#D5E3C2]">{t('languageLabel')}</p>
              <p className="text-sm font-semibold text-[#F4FBEA]">
                {currentLangMeta.nativeLabel} ({currentLangMeta.label})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLangModalOpen(true)}
            data-testid="language-editor-button"
            className="g-btn-secondary min-h-[38px] px-3.5 text-xs font-semibold"
          >
            {t('languageEditorBtn')}
          </button>
        </div>

        {onEnablePush && (
          <div className="pt-3 border-t border-white/20 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#FFE27A]/20 border border-[#FFE27A]/40 text-[#FFE27A] flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F4FBEA]">{t('pushAlertsTitle')}</p>
                <p className="text-[11px] text-[#D5E3C2]">
                  {pushPermission === 'granted'
                    ? t('pushAlertsEnabled')
                    : pushPermission === 'denied'
                      ? t('pushAlertsBlocked')
                      : t('pushAlertsHint')}
                </p>
              </div>
            </div>
            {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
              <ActionButton onClick={() => void onEnablePush()} className="g-cta shrink-0 text-xs">
                {t('pushAlertsEnableBtn')}
              </ActionButton>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-white/20">
          <button
            type="button"
            onClick={() => navigate(calendarPath)}
            className="g-btn-secondary w-full min-h-[42px] px-4 flex items-center justify-center gap-2 text-xs font-semibold"
          >
            <Calendar className="w-4 h-4 text-[#B7F26B]" aria-hidden />
            {t('maintenanceCalendarBtn')}
          </button>
        </div>
      </section>

      <button
        type="button"
        disabled={signingOut}
        onClick={handleSignOut}
        className="w-full min-h-[44px] px-4 rounded-full bg-red-500/20 border border-red-300/45 text-red-100 hover:bg-red-500/30 flex items-center justify-center gap-2 text-sm font-semibold"
      >
        <LogOut className="w-4 h-4" aria-hidden />
        {t('signOut')}
      </button>

      {/* Glass Language Selector Modal */}
      {langModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lang-dialog-title"
        >
          <div className="g-panel max-w-sm w-full p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="lang-dialog-title" className="text-base font-medium text-[#F4FBEA]">
                  {t('chooseLanguageTitle')}
                </h2>
                <p className="text-xs text-[#D5E3C2] mt-0.5">{t('chooseLanguageDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => setLangModalOpen(false)}
                aria-label={t('close')}
                className="w-9 h-9 rounded-full flex items-center justify-center bg-white/15 border border-white/30 text-[#F4FBEA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {LANGUAGE_META.map((lang) => {
                const selected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      setLanguage(lang.code);
                      setLangModalOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-[16px] border text-left transition-colors ${
                      selected
                        ? 'bg-[#B7F26B]/20 border-[#B7F26B] text-[#F4FBEA]'
                        : 'bg-white/10 border-white/25 hover:bg-white/20 text-[#D5E3C2]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#F4FBEA]">{lang.nativeLabel}</div>
                      <div className="text-xs text-[#D5E3C2]">{lang.label}</div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#B7F26B]" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </MobileLayout>
  );
};
