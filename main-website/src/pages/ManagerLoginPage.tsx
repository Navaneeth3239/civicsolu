import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { ActionButton } from '@shared/components/StateViews';
import { useAdminAuth } from '../contexts/AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export const ManagerLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { signInManager } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetMsg(null);
    if (!email.trim() || !password) {
      setError('Enter your Apartment Manager email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const me = await signInManager(email, password);
      if (me.manager_approval_status !== 'approved' || !me.apartment?.is_active) {
        navigate('/manager/status', { replace: true });
      } else {
        navigate('/manager/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setResetMsg(null);
    if (!email.trim()) {
      setError('Enter your email address first to receive a password reset link.');
      return;
    }
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    setResetting(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/manager/login`,
      });
      if (resetErr) throw new Error(resetErr.message);
      setResetMsg('Password reset instructions have been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#14243A]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden />
            Back to website
          </Link>
          <CivicSoluLogo size="sm" />
        </div>

        <div className="bg-white border border-slate-200 rounded-[14px] p-7 shadow-sm space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#087F82]">
              <ShieldCheck className="w-4 h-4" aria-hidden />
              Apartment Manager Console
            </div>
            <h1 className="text-2xl font-bold text-[#14243A]">Manager Sign In</h1>
            <p className="text-sm text-slate-600">
              Manage your apartment complaints, residents, service providers, and units.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div
              role="alert"
              className="bg-amber-50 border border-amber-200 rounded-[10px] p-3 text-xs text-amber-900"
            >
              Configure <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
              <code>main-website/.env</code> to enable sign-in.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
              <span>{error}</span>
            </div>
          )}

          {resetMsg && (
            <div
              role="status"
              className="bg-emerald-50 border border-emerald-200 rounded-[10px] p-3 flex items-start gap-2 text-sm text-emerald-800"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden />
              <span>{resetMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="manager-email" className="block text-sm font-medium text-[#14243A] mb-1">
                Work email
              </label>
              <input
                id="manager-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="manager@civicsolu.org"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="manager-password" className="block text-sm font-medium text-[#14243A]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={resetting}
                  className="text-xs font-semibold text-[#087F82] hover:underline disabled:opacity-50"
                >
                  {resetting ? 'Sending...' : 'Forgot password?'}
                </button>
              </div>
              <div className="relative">
                <input
                  id="manager-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <ActionButton type="submit" loading={submitting} fullWidth>
              Sign In as Apartment Manager
            </ActionButton>
          </form>

          <div className="pt-3 border-t border-slate-200 flex flex-col gap-2 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>New apartment complex?</span>
              <Link to="/manager/signup" className="font-semibold text-[#087F82] hover:underline">
                Register Apartment Manager
              </Link>
            </div>
            <div className="flex items-center justify-between">
              <span>Platform administrator?</span>
              <Link to="/super-admin/login" className="font-semibold text-[#14243A] hover:underline">
                Super Admin Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
