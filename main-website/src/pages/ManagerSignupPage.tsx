import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Building2 } from 'lucide-react';
import { CivicSoluLogo } from '@shared/components/CivicSoluLogo';
import { ActionButton } from '@shared/components/StateViews';
import { useAdminAuth } from '../contexts/AuthContext';
import { publicAuthApi } from '../lib/api';

export const ManagerSignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { signInManager } = useAdminAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [apartmentName, setApartmentName] = useState('');
  const [apartmentCode, setApartmentCode] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      !fullName.trim() ||
      !email.trim() ||
      password.length < 8 ||
      !apartmentName.trim() ||
      !apartmentCode.trim() ||
      !address.trim() ||
      !city.trim()
    ) {
      setError('Complete all required fields (password must be at least 8 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await publicAuthApi.managerSignup({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        apartment_name: apartmentName.trim(),
        apartment_code: apartmentCode.trim().toUpperCase(),
        address: address.trim(),
        city: city.trim(),
      });
      await signInManager(email.trim(), password);
      navigate('/manager/status', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/manager/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#14243A]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden />
            Back to Manager Sign In
          </Link>
          <CivicSoluLogo size="sm" />
        </div>

        <div className="bg-white border border-slate-200 rounded-[14px] p-7 shadow-sm space-y-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#087F82]">
              <Building2 className="w-4 h-4" aria-hidden />
              Register Apartment &amp; Manager
            </div>
            <h1 className="text-2xl font-bold text-[#14243A]">Apartment Manager Sign Up</h1>
            <p className="text-sm text-slate-600">
              Submit your apartment details for Super Admin verification. Your console unlocks as
              soon as your request is approved.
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

          <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-4" noValidate>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#14243A] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14243A] mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="manager@example.com"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14243A] mb-1">Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-[#14243A] mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14243A] mb-1">Apartment Name</label>
              <input
                type="text"
                required
                value={apartmentName}
                onChange={(e) => setApartmentName(e.target.value)}
                placeholder="Greenview Residency"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14243A] mb-1">Apartment Code</label>
              <input
                type="text"
                required
                value={apartmentCode}
                onChange={(e) => setApartmentCode(e.target.value)}
                placeholder="GRV-01"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm uppercase"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14243A] mb-1">City</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#14243A] mb-1">Address</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="42 Park Road"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2 pt-2">
              <ActionButton type="submit" loading={submitting} fullWidth>
                Submit Manager Request
              </ActionButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
