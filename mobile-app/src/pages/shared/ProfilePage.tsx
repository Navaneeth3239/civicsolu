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
      <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#14243A]">{user.full_name}</h2>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#087F82]">
              {user.role === 'resident' ? t('verifiedResident') : t('approvedProvider')}
            </p>
          </div>
          <ShieldCheck className="w-6 h-6 text-[#087F82]" aria-hidden />
        </div>

        <dl className="space-y-2.5 pt-2 border-t border-slate-100 text-sm">
          <div className="flex items-center gap-2.5 text-slate-700">
            <Mail className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
            <dd className="truncate">{user.email}</dd>
          </div>
          {user.phone && (
            <div className="flex items-center gap-2.5 text-slate-700">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
              <dd>{user.phone}</dd>
            </div>
          )}
          <div className="flex items-center gap-2.5 text-slate-700">
            <Building2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden />
            <dd>
              {user.apartment.name}
              {user.unit ? ` · ${user.unit.block_name}, Unit ${user.unit.unit_number}` : ''}
            </dd>
          </div>
        </dl>

        {user.role === 'service_provider' && (
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-[10px] px-3 py-2.5">
              <span className="text-xs font-semibold text-slate-600">{t('serviceRatingLabel')}</span>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#14243A] tabular-nums">
                <Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden />
                {user.average_rating ? `${user.average_rating.toFixed(1)} / 5` : 'No ratings yet'}
                {user.rating_count ? (
                  <span className="text-xs font-normal text-slate-500">({user.rating_count})</span>
                ) : null}
              </span>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('authorizedCategoriesLabel')}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {user.eligible_categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="text-xs font-medium bg-slate-100 border border-slate-200 rounded-[8px] px-2.5 py-1 text-[#14243A]"
                  >
                    {cat.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Language Editor Card */}
      <section className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#E6F4F4] text-[#087F82] flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" aria-hidden />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">{t('languageLabel')}</p>
              <p className="text-sm font-bold text-[#14243A]">
                {currentLangMeta.nativeLabel} ({currentLangMeta.label})
              </p>
            </div>
          </div>
          <ActionButton
            variant="secondary"
            onClick={() => setLangModalOpen(true)}
            data-testid="language-editor-button"
          >
            {t('languageEditorBtn')}
          </ActionButton>
        </div>

        {/* Push Notifications Status & Enable */}
        {onEnablePush && (
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-[10px] bg-slate-100 text-[#14243A] flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#14243A]">{t('pushAlertsTitle')}</p>
                <p className="text-[11px] text-slate-600">
                  {pushPermission === 'granted'
                    ? t('pushAlertsEnabled')
                    : pushPermission === 'denied'
                      ? t('pushAlertsBlocked')
                      : t('pushAlertsHint')}
                </p>
              </div>
            </div>
            {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
              <ActionButton onClick={() => void onEnablePush()} className="shrink-0">
                {t('pushAlertsEnableBtn')}
              </ActionButton>
            )}
          </div>
        )}

        {/* Preventive Maintenance Calendar Link */}
        <div className="pt-3 border-t border-slate-100">
          <ActionButton variant="secondary" fullWidth onClick={() => navigate(calendarPath)}>
            <Calendar className="w-4 h-4" aria-hidden />
            {t('maintenanceCalendarBtn')}
          </ActionButton>
        </div>
      </section>

      <ActionButton
        variant="secondary"
        fullWidth
        loading={signingOut}
        onClick={handleSignOut}
        className="text-red-700 border-red-200 hover:bg-red-50"
      >
        <LogOut className="w-4 h-4" aria-hidden />
        {t('signOut')}
      </ActionButton>

      {/* Language Editor Modal */}
      {langModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lang-dialog-title"
        >
          <div className="bg-white border border-slate-200 rounded-[16px] max-w-sm w-full p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="lang-dialog-title" className="text-base font-bold text-[#14243A]">
                  {t('chooseLanguageTitle')}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">{t('chooseLanguageDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => setLangModalOpen(false)}
                aria-label={t('close')}
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-slate-500 hover:bg-slate-100"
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
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-[12px] border text-left transition-colors ${
                      selected
                        ? 'bg-[#E6F4F4] border-[#087F82] text-[#14243A]'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{lang.nativeLabel}</div>
                      <div className="text-xs text-slate-500">{lang.label}</div>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#087F82]" aria-hidden />}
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
