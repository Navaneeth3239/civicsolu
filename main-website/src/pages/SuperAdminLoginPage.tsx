import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { ActionButton } from '@shared/components/StateViews';
import { useAdminAuth } from '../contexts/AuthContext';

export const SuperAdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { signInSuperAdmin } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your Super Admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInSuperAdmin(email, password);
      navigate('/super-admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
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
              Platform Governance
            </div>
            <h1 className="text-2xl font-bold text-[#14243A]">Super Admin Sign In</h1>
            <p className="text-sm text-slate-600">
              Monitor all apartments, approve Apartment Managers, and inspect platform-wide metrics.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="sa-email" className="block text-sm font-medium text-[#14243A] mb-1">
                Super Admin email
              </label>
              <input
                id="sa-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="superadmin123@gmail.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sa-password" className="block text-sm font-medium text-[#14243A] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="sa-password"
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
              Sign In to Super Admin Console
            </ActionButton>
          </form>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Managing a single apartment?</span>
            <Link to="/manager/login" className="font-semibold text-[#087F82] hover:underline">
              Apartment Manager Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
