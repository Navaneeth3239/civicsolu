import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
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
    <div className="min-h-screen bg-[#F5F7FA] max-w-md mx-auto px-5 py-6 safe-top safe-bottom border-x border-slate-200/70 flex flex-col">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/role-select')}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-sm font-medium text-slate-600 hover:text-[#14243A]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden />
          {t('changeRole')}
        </button>
        <CivicSoluLogo size="sm" />
      </div>

      <div className="mt-6 bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-5">
        <div>
          <span
            className={`inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-[10px] mb-2 ${
              isResident
                ? 'bg-[#E6F4F4] text-[#087F82]'
                : 'bg-[#14243A] text-white'
            }`}
          >
            {isResident ? 'Resident Portal' : 'Service Provider Portal'}
          </span>
          <h1 className="text-xl font-bold text-[#14243A]">{title}</h1>
          <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
        </div>

        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2.5 text-sm text-red-800"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#14243A] mb-1">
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
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] focus:border-[#087F82] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[#14243A] mb-1">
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
                className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm text-[#0F172A] focus:border-[#087F82] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500 hover:text-[#14243A]"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-[#087F82] hover:underline py-1"
            >
              {t('forgotPassword')}
            </Link>
          </div>

          <ActionButton type="submit" loading={submitting} fullWidth>
            {submitting ? t('verifyingAccount') : t('signIn')}
          </ActionButton>
        </form>

        {!isResident && (
          <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-600">
            New technician?{' '}
            <Link to="/signup/provider" className="font-semibold text-[#087F82] hover:underline">
              {t('createProviderAccount')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
