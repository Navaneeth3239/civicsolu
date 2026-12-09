import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { ActionButton } from '@shared/components/StateViews';
import { supabase } from '../../lib/supabase';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    if (!supabase) {
      setError('Supabase is not configured yet.');
      return;
    }
    setSubmitting(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (resetErr) throw resetErr;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen max-w-[420px] mx-auto px-4 py-6 safe-top safe-bottom flex flex-col gap-3 g-app">
      <div className="g-panel px-4 py-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-medium text-[#D5E3C2] hover:text-[#F4FBEA]"
        >
          <ArrowLeft className="w-4 h-4 text-[#B7F26B]" aria-hidden />
          Back
        </button>
        <span className="font-display text-lg font-medium text-[#F4FBEA]">
          Civic<span className="text-[#B7F26B]">Solu</span>
        </span>
      </div>

      <div className="g-panel p-6 space-y-4">
        <h1 className="text-xl font-medium text-[#F4FBEA]">Reset Password</h1>
        <p className="text-sm text-[#D5E3C2]">
          Enter your registered email and we will send a password recovery link.
        </p>

        {sent ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-[10px] p-4 flex items-start gap-2.5 text-sm text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden />
            <span>Recovery instructions have been sent if an account matches that email.</span>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            {error && (
              <div role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-[10px] p-3">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="reset-email" className="block text-sm font-medium text-[#14243A] mb-1">
                Email address
              </label>
              <input
                id="reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>
            <ActionButton type="submit" loading={submitting} fullWidth>
              Send Recovery Link
            </ActionButton>
          </form>
        )}
      </div>
    </div>
  );
};
