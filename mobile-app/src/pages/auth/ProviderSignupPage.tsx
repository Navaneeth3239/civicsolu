import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { mobileApi } from '../../lib/api';

export const ProviderSignupPage: React.FC = () => {
  const navigate = useNavigate();

  const apartmentsQuery = useQuery({
    queryKey: ['public', 'apartments'],
    queryFn: () => mobileApi.getPublicApartments(),
  });
  const categoriesQuery = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: () => mobileApi.getPublicCategories(),
  });

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [apartmentId, setApartmentId] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!apartmentId && apartmentsQuery.data?.length) {
      setApartmentId(apartmentsQuery.data[0].id);
    }
  }, [apartmentId, apartmentsQuery.data]);

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim().includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!apartmentId) {
      setError('Please select an apartment complex.');
      return;
    }
    if (selectedCategories.length === 0) {
      setError('Please select at least one service category you are qualified for.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await mobileApi.signupProvider({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        apartment_id: apartmentId,
        category_ids: selectedCategories,
      });
      setSuccessMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const loadingMeta = apartmentsQuery.isLoading || categoriesQuery.isLoading;
  const metaError = apartmentsQuery.error || categoriesQuery.error;

  return (
    <div className="min-h-screen bg-[#F5F7FA] max-w-md mx-auto px-5 py-6 safe-top safe-bottom border-x border-slate-200/70 flex flex-col">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/login/provider')}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-sm font-medium text-slate-600 hover:text-[#14243A]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden />
          Back to Sign In
        </button>
        <CivicSoluLogo size="sm" />
      </div>

      <div className="mt-5 bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-5">
        <div>
          <span className="inline-block text-[11px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-[10px] mb-2 bg-[#14243A] text-white">
            Service Provider Registration
          </span>
          <h1 className="text-xl font-bold text-[#14243A]">Create Provider Account</h1>
          <p className="text-sm text-slate-600 mt-1">
            Register your service technician profile. An apartment administrator will verify and
            approve your account before you can accept jobs.
          </p>
        </div>

        {successMsg ? (
          <div className="space-y-4">
            <div
              role="status"
              className="bg-emerald-50 border border-emerald-200 rounded-[12px] p-4 flex items-start gap-3 text-sm text-emerald-950"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden />
              <div className="space-y-1">
                <p className="font-semibold">Account Submitted for Approval</p>
                <p className="text-xs leading-relaxed text-emerald-900">{successMsg}</p>
              </div>
            </div>
            <ActionButton fullWidth onClick={() => navigate('/login/provider')}>
              Go to Service Provider Sign In
            </ActionButton>
          </div>
        ) : loadingMeta ? (
          <SkeletonCard count={2} />
        ) : metaError ? (
          <ErrorState
            message={metaError instanceof Error ? metaError.message : 'Unable to load apartments.'}
            onRetry={() => {
              void apartmentsQuery.refetch();
              void categoriesQuery.refetch();
            }}
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2.5 text-sm text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="sp-name" className="block text-sm font-medium text-[#14243A] mb-1">
                Full Name
              </label>
              <input
                id="sp-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Suresh Kumar"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sp-email" className="block text-sm font-medium text-[#14243A] mb-1">
                Email Address
              </label>
              <input
                id="sp-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="technician@example.com"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sp-phone" className="block text-sm font-medium text-[#14243A] mb-1">
                Phone Number (Optional)
              </label>
              <input
                id="sp-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98000 00000"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sp-apt" className="block text-sm font-medium text-[#14243A] mb-1">
                Apartment Complex
              </label>
              <select
                id="sp-apt"
                value={apartmentId}
                onChange={(e) => setApartmentId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 bg-white text-sm focus:border-[#087F82] focus:outline-none"
              >
                {apartmentsQuery.data?.map((apt) => (
                  <option key={apt.id} value={apt.id}>
                    {apt.name} {apt.city ? `(${apt.city})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#14243A] mb-1.5">
                Service Categories (Select at least one)
              </span>
              <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                {categoriesQuery.data?.map((cat) => {
                  const checked = selectedCategories.includes(cat.id);
                  return (
                    <label
                      key={cat.id}
                      className={`flex items-center gap-3 min-h-[44px] px-3 py-2 rounded-[10px] border text-sm cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[#E6F4F4] border-[#087F82] text-[#14243A] font-medium'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat.id)}
                        className="w-4 h-4 accent-[#087F82]"
                      />
                      <span>{cat.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="sp-pass" className="block text-sm font-medium text-[#14243A] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="sp-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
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

            <div>
              <label
                htmlFor="sp-confirm-pass"
                className="block text-sm font-medium text-[#14243A] mb-1"
              >
                Confirm Password
              </label>
              <input
                id="sp-confirm-pass"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
            </div>

            <ActionButton type="submit" loading={submitting} fullWidth>
              {submitting ? 'Creating Account...' : 'Create Provider Account'}
            </ActionButton>

            <p className="text-center text-xs text-slate-600 pt-1">
              Already approved?{' '}
              <Link to="/login/provider" className="font-semibold text-[#087F82] hover:underline">
                Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
