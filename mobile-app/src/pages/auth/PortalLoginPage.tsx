import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { ActionButton } from '@shared/components/StateViews';
import { useAuth, type MobilePortalRole } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';

export const PortalLoginPage: React.FC<{ role: MobilePortalRole }> = ({ role }) => {
  const navigate = useNavigate();
  const { signInForPortal } = useAuth();
  const { t } = useI18n();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isResident = role === 'resident';
  const title = isResident ? t('residentSignIn') : t('providerSignIn');
  const subtitle = isResident
    ? 'Sign in with your verified apartment resident credentials.'
    : 'Sign in with your approved maintenance technician credentials.';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const me = await signInForPortal(email, password, role);
      navigate(me.role === 'resident' ? '/resident/home' : '/provider/home', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen max-w-[420px] mx-auto px-4 py-6 safe-top safe-bottom flex flex-col gap-3 g-app">
      <div className="g-panel px-4 py-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/role-select')}
          className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-[#D5E3C2] hover:text-[#F4FBEA]"
        >
          <ArrowLeft className="w-4 h-4 text-[#B7F26B]" aria-hidden />
          {t('changeRole')}
        </button>
        <span className="font-display text-lg font-medium text-[#F4FBEA]">
          Civic<span className="text-[#B7F26B]">Solu</span>
        </span>
      </div>

      <div className="g-panel p-6 space-y-5">
        <div>
          <span
            className={`inline-block text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full mb-2.5 ${
              isResident ? 'bg-[#B7F26B] text-[#173300]' : 'bg-[#FFE27A] text-[#2B2200]'
            }`}
          >
            {isResident ? 'Resident Portal' : 'Service Provider Portal'}
          </span>
          <h1 className="text-2xl font-medium text-[#F4FBEA]">{title}</h1>
          <p className="text-sm text-[#D5E3C2] mt-1">{subtitle}</p>
        </div>

        {error && (
          <div
            role="alert"
            className="bg-red-500/20 border border-red-300/50 rounded-[14px] p-3 flex items-start gap-2.5 text-sm text-red-100"
          >
            <AlertCircle className="w-4 h-4 text-red-200 shrink-0 mt-0.5" aria-hidden />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#F4FBEA] mb-1">
              {t('emailAddress')}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="g-input w-full min-h-[44px] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[#F4FBEA] mb-1">
              {t('password')}
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="g-input w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#D5E3C2] hover:text-[#F4FBEA]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#FFE27A] hover:underline py-1"
            >
              {t('forgotPassword')}
            </Link>
          </div>

          <ActionButton type="submit" loading={submitting} fullWidth className="g-cta">
            {submitting ? t('verifyingAccount') : t('signIn')}
          </ActionButton>
        </form>

        {!isResident && (
          <div className="pt-3 border-t border-white/20 text-center text-xs text-[#D5E3C2]">
            New technician?{' '}
            <Link to="/signup/provider" className="font-semibold text-[#B7F26B] hover:underline">
              {t('createProviderAccount')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
