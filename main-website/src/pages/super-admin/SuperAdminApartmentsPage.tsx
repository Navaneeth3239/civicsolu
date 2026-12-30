import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, X } from 'lucide-react';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { StatusChip } from '@shared/components/StatusChip';
import { SuperAdminLayout } from '../../components/SuperAdminLayout';
import { superAdminApi } from '../../lib/api';

export const SuperAdminApartmentsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [inspectAptId, setInspectAptId] = useState<string | null>(null);
  const [inspectTab, setInspectTab] = useState<'residents' | 'providers' | 'complaints'>('residents');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const apartmentsQuery = useQuery({
    queryKey: ['super-admin', 'apartments'],
    queryFn: superAdminApi.getApartments,
  });

  const categoriesQuery = useQuery({
    queryKey: ['super-admin', 'categories'],
    queryFn: superAdminApi.getCategories,
  });

  const resReadonly = useQuery({
    queryKey: ['super-admin', 'apt-residents', inspectAptId],
    queryFn: () => superAdminApi.getApartmentResidents(inspectAptId!),
    enabled: Boolean(inspectAptId && inspectTab === 'residents'),
  });

  const provReadonly = useQuery({
    queryKey: ['super-admin', 'apt-providers', inspectAptId],
    queryFn: () => superAdminApi.getApartmentProviders(inspectAptId!),
    enabled: Boolean(inspectAptId && inspectTab === 'providers'),
  });

  const compReadonly = useQuery({
    queryKey: ['super-admin', 'apt-complaints', inspectAptId],
    queryFn: () => superAdminApi.getApartmentComplaints(inspectAptId!),
    enabled: Boolean(inspectAptId && inspectTab === 'complaints'),
  });

  const createApt = useMutation({
    mutationFn: () =>
      superAdminApi.createApartment({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        address: address.trim(),
        city: city.trim(),
        is_active: true,
      }),
    onSuccess: () => {
      setName('');
      setCode('');
      setAddress('');
      setCity('');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (e) => setErrorMsg(e instanceof Error ? e.message : 'Unable to create apartment.'),
  });

  const toggleApt = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      superAdminApi.updateApartment(id, { is_active }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['super-admin'] }),
  });

  const createCategory = useMutation({
    mutationFn: () =>
      superAdminApi.createCategory({
        slug: catSlug.trim().toLowerCase(),
        name: catName.trim(),
        description: catDesc.trim(),
        icon_name: 'Wrench',
      }),
    onSuccess: () => {
      setCatSlug('');
      setCatName('');
      setCatDesc('');
      void queryClient.invalidateQueries({ queryKey: ['super-admin', 'categories'] });
    },
  });

  const toggleCategory = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      superAdminApi.updateCategory(id, { is_active }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['super-admin', 'categories'] }),
  });

  return (
    <SuperAdminLayout title="Apartments & Shared Categories">
      {errorMsg && <ErrorState message={errorMsg} />}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Apartments */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-[#14243A]">Apartments</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim() && code.trim() && address.trim() && city.trim()) createApt.mutate();
            }}
            className="grid sm:grid-cols-2 gap-2.5"
          >
            <input
              type="text"
              placeholder="Apartment Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[42px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="Code (e.g., SKY-02)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="min-h-[42px] px-3 rounded-[10px] border border-slate-300 text-sm uppercase"
            />
            <input
              type="text"
              placeholder="Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="min-h-[42px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="City"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="min-h-[42px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <div className="sm:col-span-2">
              <ActionButton type="submit" loading={createApt.isPending} fullWidth>
                <Plus className="w-4 h-4" aria-hidden />
                Create Apartment
              </ActionButton>
            </div>
          </form>

          {apartmentsQuery.isLoading ? (
            <SkeletonCard count={2} />
          ) : (
            <div className="space-y-2.5">
              {apartmentsQuery.data?.map((apt) => (
                <div
                  key={apt.id}
                  className="border border-slate-200 rounded-[12px] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#14243A]">
                      {apt.name}{' '}
                      <span className="text-xs font-mono text-slate-500">({apt.code})</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {apt.city} · Manager: {apt.manager_name ?? 'Unassigned'} ·{' '}
                      {apt.residents_count} Res · {apt.providers_count} Prov ·{' '}
                      {apt.complaints_count} Complaints
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <ActionButton
                      variant="secondary"
                      onClick={() => {
                        setInspectAptId(apt.id);
                        setInspectTab('residents');
                      }}
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden />
                      Inspect
                    </ActionButton>
                    <ActionButton
                      variant={apt.is_active ? 'danger' : 'primary'}
                      onClick={() => toggleApt.mutate({ id: apt.id, is_active: !apt.is_active })}
                    >
                      {apt.is_active ? 'Deactivate' : 'Activate'}
                    </ActionButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Shared Categories (Super Admin only) */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-[#14243A]">Shared Maintenance Categories</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (catSlug.trim() && catName.trim()) createCategory.mutate();
            }}
            className="space-y-2.5"
          >
            <input
              type="text"
              placeholder="Slug (e.g., pest-control)"
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="Display Name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <input
              type="text"
              placeholder="Description"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <ActionButton type="submit" loading={createCategory.isPending} fullWidth>
              Create Category
            </ActionButton>
          </form>

          {categoriesQuery.isLoading ? (
            <SkeletonCard count={2} />
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {categoriesQuery.data?.map((c) => (
                <div
                  key={c.id}
                  className="border border-slate-200 rounded-[10px] p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#14243A]">{c.name}</p>
                    <p className="text-xs text-slate-500 truncate">{c.description}</p>
                  </div>
                  <ActionButton
                    variant="secondary"
                    onClick={() => toggleCategory.mutate({ id: c.id, is_active: !c.is_active })}
                  >
                    {c.is_active ? 'Active' : 'Disabled'}
                  </ActionButton>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Read-only Apartment Inspection Modal */}
      {inspectAptId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-[14px] max-w-3xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-[#14243A]">
                Read-Only Apartment Data
              </h2>
              <button
                type="button"
                onClick={() => setInspectAptId(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Close inspection modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              {(['residents', 'providers', 'complaints'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setInspectTab(tab)}
                  className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold capitalize border ${
                    inspectTab === tab
                      ? 'bg-[#14243A] text-white border-[#14243A]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {inspectTab === 'residents' && (
              <div className="space-y-2">
                {resReadonly.isLoading ? (
                  <SkeletonCard count={2} />
                ) : resReadonly.data?.items.length ? (
                  resReadonly.data.items.map((r) => (
                    <div key={r.user_id} className="border border-slate-200 rounded-[10px] p-3 text-xs flex justify-between">
                      <div>
                        <p className="font-semibold text-[#14243A]">{r.full_name}</p>
                        <p className="text-slate-500">{r.email} · {r.block_name} {r.unit_number}</p>
                      </div>
                      <span className="capitalize font-semibold text-[#087F82]">{r.verification_status}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No residents in this apartment.</p>
                )}
              </div>
            )}

            {inspectTab === 'providers' && (
              <div className="space-y-2">
                {provReadonly.isLoading ? (
                  <SkeletonCard count={2} />
                ) : provReadonly.data?.items.length ? (
                  provReadonly.data.items.map((p) => (
                    <div key={p.user_id} className="border border-slate-200 rounded-[10px] p-3 text-xs flex justify-between">
                      <div>
                        <p className="font-semibold text-[#14243A]">{p.full_name}</p>
                        <p className="text-slate-500">{p.email} · {p.categories.map((c) => c.name).join(', ')}</p>
                      </div>
                      <span className="capitalize font-semibold text-[#087F82]">{p.approval_status}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No service providers in this apartment.</p>
                )}
              </div>
            )}

            {inspectTab === 'complaints' && (
              <div className="space-y-2">
                {compReadonly.isLoading ? (
                  <SkeletonCard count={2} />
                ) : compReadonly.data?.items.length ? (
                  compReadonly.data.items.map((c) => (
                    <div key={c.id} className="border border-slate-200 rounded-[10px] p-3 text-xs flex justify-between items-center gap-3">
                      <div>
                        <p className="font-semibold text-[#14243A]">
                          {c.complaint_code}: {c.title}
                        </p>
                        <p className="text-slate-500">
                          {c.category_name} · {c.location_label} · Resident: {c.resident_name ?? '—'}
                        </p>
                      </div>
                      <StatusChip status={c.status} compact />
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No complaints in this apartment.</p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
};
