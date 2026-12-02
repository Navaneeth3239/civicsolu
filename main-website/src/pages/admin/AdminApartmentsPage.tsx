import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

export const AdminApartmentsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const blocksQuery = useQuery({ queryKey: ['admin', 'blocks'], queryFn: adminApi.getBlocks });
  const unitsQuery = useQuery({ queryKey: ['admin', 'units'], queryFn: adminApi.getUnits });
  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: adminApi.getCategories,
  });

  const [blockName, setBlockName] = useState('');
  const [unitBlockId, setUnitBlockId] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [unitFloor, setUnitFloor] = useState('');

  const [catSlug, setCatSlug] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createBlock = useMutation({
    mutationFn: () => adminApi.createBlock(blockName.trim()),
    onSuccess: () => {
      setBlockName('');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'blocks'] });
    },
    onError: (e) => setErrorMsg(e instanceof Error ? e.message : 'Unable to add block.'),
  });

  const createUnit = useMutation({
    mutationFn: () =>
      adminApi.createUnit({
        block_id: unitBlockId || blocksQuery.data?.[0]?.id || '',
        unit_number: unitNumber.trim(),
        floor: unitFloor.trim(),
      }),
    onSuccess: () => {
      setUnitNumber('');
      setUnitFloor('');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'units'] });
    },
    onError: (e) => setErrorMsg(e instanceof Error ? e.message : 'Unable to add unit.'),
  });

  const createCategory = useMutation({
    mutationFn: () =>
      adminApi.createCategory({
        slug: catSlug.trim().toLowerCase(),
        name: catName.trim(),
        description: catDesc.trim(),
        icon_name: 'Wrench',
      }),
    onSuccess: () => {
      setCatSlug('');
      setCatName('');
      setCatDesc('');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
    },
    onError: (e) => setErrorMsg(e instanceof Error ? e.message : 'Unable to add category.'),
  });

  const toggleCategory = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      adminApi.updateCategory(id, { is_active }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] }),
  });

  return (
    <AdminLayout title="Units & Categories">
      {errorMsg && <ErrorState message={errorMsg} />}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Blocks & Units */}
        <section className="bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-[#14243A]">Blocks &amp; Apartment Units</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (blockName.trim()) createBlock.mutate();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={blockName}
              onChange={(e) => setBlockName(e.target.value)}
              placeholder="New block name (e.g., Block C)"
              className="flex-1 min-h-[44px] px-3.5 rounded-[10px] border border-slate-300 text-sm"
            />
            <ActionButton type="submit" loading={createBlock.isPending}>
              <Plus className="w-4 h-4" aria-hidden />
              Add Block
            </ActionButton>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (unitNumber.trim() && (unitBlockId || blocksQuery.data?.[0]?.id)) {
                createUnit.mutate();
              }
            }}
            className="grid sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100"
          >
            <select
              value={unitBlockId || blocksQuery.data?.[0]?.id || ''}
              onChange={(e) => setUnitBlockId(e.target.value)}
              aria-label="Select block"
              className="min-h-[44px] px-3 rounded-[10px] border border-slate-300 bg-white text-sm"
            >
              {blocksQuery.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={unitNumber}
              onChange={(e) => setUnitNumber(e.target.value)}
              placeholder="Unit (e.g., C-301)"
              className="min-h-[44px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={unitFloor}
                onChange={(e) => setUnitFloor(e.target.value)}
                placeholder="Floor"
                className="w-full min-h-[44px] px-3 rounded-[10px] border border-slate-300 text-sm"
              />
              <ActionButton type="submit" loading={createUnit.isPending}>
                Add
              </ActionButton>
            </div>
          </form>

          {unitsQuery.isLoading ? (
            <SkeletonCard count={2} />
          ) : (
            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-[10px]">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Block</th>
                    <th className="px-4 py-2.5">Unit</th>
                    <th className="px-4 py-2.5">Floor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {unitsQuery.data?.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-2.5 font-medium text-[#14243A]">{u.block_name}</td>
                      <td className="px-4 py-2.5">{u.unit_number}</td>
                      <td className="px-4 py-2.5 text-slate-500">{u.floor || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Categories */}
        <section className="bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-[#14243A]">Maintenance Categories</h2>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (catSlug.trim() && catName.trim()) createCategory.mutate();
            }}
            className="grid sm:grid-cols-2 gap-2"
          >
            <input
              type="text"
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="Slug (e.g., pest-control)"
              className="min-h-[44px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Display Name"
              className="min-h-[44px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              className="sm:col-span-2 min-h-[44px] px-3 rounded-[10px] border border-slate-300 text-sm"
            />
            <div className="sm:col-span-2">
              <ActionButton type="submit" loading={createCategory.isPending} fullWidth>
                <Plus className="w-4 h-4" aria-hidden />
                Create Category
              </ActionButton>
            </div>
          </form>

          {categoriesQuery.isLoading ? (
            <SkeletonCard count={2} />
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {categoriesQuery.data?.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-[10px] border border-slate-200"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#14243A]">{cat.name}</div>
                    <div className="text-xs text-slate-500 truncate">{cat.description}</div>
                  </div>
                  <ActionButton
                    variant="secondary"
                    onClick={() =>
                      toggleCategory.mutate({ id: cat.id, is_active: !cat.is_active })
                    }
                  >
                    {cat.is_active ? 'Active' : 'Disabled'}
                  </ActionButton>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
};
