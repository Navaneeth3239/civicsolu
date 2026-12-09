import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  MessageCircle,
  UserPlus,
  X,
} from 'lucide-react';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { ResidentAdminItem, VerificationStatus } from '@shared/types/api';
import { AdminLayout } from '../../components/AdminLayout';
import { useAdminAuth } from '../../contexts/AuthContext';
import { adminApi } from '../../lib/api';

const BADGE: Record<VerificationStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
};

function sanitizeWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

function buildDefaultCredentialsMessage(params: {
  residentName: string;
  apartmentName: string;
  blockName: string;
  unitNumber: string;
  email: string;
  password?: string;
}): string {
  const lines = [
    `Hello ${params.residentName},`,
    '',
    `Your CivicSolu Resident account for ${params.apartmentName} (${params.blockName} - Unit ${params.unitNumber}) is ready.`,
    '',
    'Login Portal: Resident Login (CivicSolu Mobile App)',
    `Username (Mail ID): ${params.email}`,
  ];
  if (params.password) {
    lines.push(`Password: ${params.password}`);
  }
  lines.push('', 'Please sign in to submit and track apartment maintenance complaints.');
  return lines.join('\n');
}

function generateStrongPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
  let out = 'Cs@';
  for (let i = 0; i < 7; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const AdminResidentsPage: React.FC = () => {
  const { user } = useAdminAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const residentsQuery = useQuery({
    queryKey: ['admin', 'residents'],
    queryFn: () => adminApi.getResidents(),
  });
  const unitsQuery = useQuery({
    queryKey: ['admin', 'units'],
    queryFn: () => adminApi.getUnits(),
  });

  // Create Resident Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [unitId, setUnitId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // WhatsApp Share Modal State (used both right after creation and from table rows)
  const [waTarget, setWaTarget] = useState<{
    resident: ResidentAdminItem;
    password?: string;
    message: string;
    copied: boolean;
  } | null>(null);

  useEffect(() => {
    if (!unitId && unitsQuery.data?.length) {
      setUnitId(unitsQuery.data[0].id);
    }
  }, [unitId, unitsQuery.data]);

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: VerificationStatus }) =>
      adminApi.verifyResident(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'residents'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createResident({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        unit_id: unitId || unitsQuery.data?.[0]?.id || '',
        password,
        verification_status: 'verified',
      }),
    onMutate: () => setFormError(null),
    onSuccess: (created) => {
      const createdPassword = password;
      setCreateOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'residents'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });

      setWaTarget({
        resident: created,
        password: createdPassword,
        copied: false,
        message: buildDefaultCredentialsMessage({
          residentName: created.full_name,
          apartmentName: user?.apartment.name ?? 'CivicSolu',
          blockName: created.block_name,
          unitNumber: created.unit_number,
          email: created.email,
          password: createdPassword,
        }),
      });
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'Unable to create resident account.');
    },
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (fullName.trim().length < 2) {
      setFormError('Enter resident full name (at least 2 characters).');
      return;
    }
    if (!email.trim().includes('@')) {
      setFormError('Enter a valid email address (used as login username).');
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setFormError('Enter a valid WhatsApp phone number (e.g., +91 98000 00000).');
      return;
    }
    if (!unitId && !unitsQuery.data?.length) {
      setFormError('Create at least one apartment unit first under Units & Categories.');
      return;
    }
    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }
    createMutation.mutate();
  };

  const openWhatsAppDialogForResident = (r: ResidentAdminItem) => {
    setWaTarget({
      resident: r,
      copied: false,
      message: buildDefaultCredentialsMessage({
        residentName: r.full_name,
        apartmentName: user?.apartment.name ?? 'CivicSolu',
        blockName: r.block_name,
        unitNumber: r.unit_number,
        email: r.email,
      }),
    });
  };

  const items = residentsQuery.data?.items ?? [];

  return (
    <AdminLayout title="Resident Directory">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-[#14243A]">
            Admin-Only Resident Provisioning &amp; WhatsApp Connect
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Create verified resident accounts and share their login username (mail ID) and password
            directly via WhatsApp.
          </p>
        </div>
        <ActionButton
          onClick={() => {
            setFormError(null);
            setPassword(generateStrongPassword());
            setCreateOpen(true);
          }}
        >
          <UserPlus className="w-4 h-4" aria-hidden />
          Create Resident Login
        </ActionButton>
      </div>

      {residentsQuery.isLoading ? (
        <SkeletonCard count={3} />
      ) : residentsQuery.isError ? (
        <ErrorState
          message={residentsQuery.error.message}
          onRetry={() => residentsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No residents found"
          description="Use Create Resident Login above to provision a resident account for your apartment."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Resident</th>
                  <th className="px-5 py-3.5">Block &amp; Unit</th>
                  <th className="px-5 py-3.5">WhatsApp / Phone</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r) => (
                  <tr
                    key={r.user_id}
                    onClick={() => navigate(`/admin/residents/previw?id=${r.user_id}`)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#14243A] hover:text-[#087F82]">
                        {r.full_name}
                      </div>
                      <div className="text-xs text-slate-500">{r.email}</div>
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {r.block_name} &middot; Unit {r.unit_number}
                    </td>
                    <td className="px-5 py-4 text-slate-600 tabular-nums">{r.phone || '—'}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-[10px] border text-xs font-semibold capitalize ${
                          BADGE[r.verification_status]
                        }`}
                      >
                        {r.verification_status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <ActionButton
                          variant="secondary"
                          disabled={!r.phone}
                          onClick={() => openWhatsAppDialogForResident(r)}
                          className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        >
                          <MessageCircle className="w-4 h-4" aria-hidden />
                          WhatsApp
                        </ActionButton>
                        {r.verification_status !== 'verified' && (
                          <ActionButton
                            loading={verifyMutation.isPending}
                            onClick={() =>
                              verifyMutation.mutate({ id: r.user_id, status: 'verified' })
                            }
                          >
                            <Check className="w-4 h-4" aria-hidden />
                            Verify
                          </ActionButton>
                        )}
                        {r.verification_status !== 'rejected' && (
                          <ActionButton
                            variant="secondary"
                            loading={verifyMutation.isPending}
                            onClick={() =>
                              verifyMutation.mutate({ id: r.user_id, status: 'rejected' })
                            }
                          >
                            <X className="w-4 h-4" aria-hidden />
                            Reject
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Resident Modal (Admin Only) */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-[14px] max-w-md w-full p-6 shadow-xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#14243A]">Create Resident Login</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[10px] text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-3.5" noValidate>
              <div>
                <label htmlFor="res-name" className="block text-xs font-semibold text-[#14243A] mb-1">
                  Resident Full Name
                </label>
                <input
                  id="res-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Arjun Mehta"
                  className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="res-email" className="block text-xs font-semibold text-[#14243A] mb-1">
                  Username (Mail ID)
                </label>
                <input
                  id="res-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="resident@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="res-phone" className="block text-xs font-semibold text-[#14243A] mb-1">
                  WhatsApp Phone Number
                </label>
                <input
                  id="res-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98000 00000"
                  className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="res-unit" className="block text-xs font-semibold text-[#14243A] mb-1">
                  Block &amp; Unit
                </label>
                <select
                  id="res-unit"
                  value={unitId || unitsQuery.data?.[0]?.id || ''}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-slate-300 bg-white text-sm"
                >
                  {unitsQuery.data?.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.block_name} &middot; Unit {u.unit_number}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="res-pass" className="text-xs font-semibold text-[#14243A]">
                    Initial Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setPassword(generateStrongPassword())}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F82] hover:underline"
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden />
                    Regenerate
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="res-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-[44px] pl-3.5 pr-11 rounded-[10px] border border-slate-300 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <ActionButton variant="secondary" type="button" onClick={() => setCreateOpen(false)}>
                  Cancel
                </ActionButton>
                <ActionButton type="submit" loading={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create & Prepare WhatsApp'}
                </ActionButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Share Modal */}
      {waTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-[14px] max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-700">
                <MessageCircle className="w-5 h-5" aria-hidden />
                <h2 className="text-lg font-bold text-[#14243A]">
                  Send Resident Login via WhatsApp
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWaTarget(null)}
                aria-label="Close WhatsApp dialog"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[10px] text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-[10px] p-3 text-xs text-slate-700 space-y-1">
              <div>
                <strong>Resident:</strong> {waTarget.resident.full_name} ({waTarget.resident.block_name}{' '}
                &middot; {waTarget.resident.unit_number})
              </div>
              <div>
                <strong>WhatsApp To:</strong> +{sanitizeWhatsAppPhone(waTarget.resident.phone)}
              </div>
              <div>
                <strong>Username (Mail ID):</strong> {waTarget.resident.email}
              </div>
              {waTarget.password && (
                <div>
                  <strong>Password:</strong> <code>{waTarget.password}</code>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="wa-msg" className="block text-xs font-semibold text-[#14243A] mb-1">
                Default WhatsApp Message (Editable)
              </label>
              <textarea
                id="wa-msg"
                rows={7}
                value={waTarget.message}
                onChange={(e) =>
                  setWaTarget((prev) => (prev ? { ...prev, message: e.target.value, copied: false } : null))
                }
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-xs font-mono leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <ActionButton
                variant="secondary"
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(waTarget.message);
                  setWaTarget((prev) => (prev ? { ...prev, copied: true } : null));
                }}
              >
                <Copy className="w-4 h-4" aria-hidden />
                {waTarget.copied ? 'Copied!' : 'Copy Message'}
              </ActionButton>
              <a
                href={`https://wa.me/${sanitizeWhatsAppPhone(waTarget.resident.phone)}?text=${encodeURIComponent(
                  waTarget.message,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#087F82] hover:bg-[#066669] text-white text-sm font-semibold shadow-sm transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden />
                Open WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
