import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, PauseCircle } from 'lucide-react';
import { RatingStars } from '@shared/components/RatingStars';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { ProviderAdminItem, ProviderApprovalStatus } from '@shared/types/api';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

const BADGE: Record<ProviderApprovalStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  suspended: 'bg-red-50 text-red-800 border-red-200',
};

export const AdminProvidersPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editingProvider, setEditingProvider] = useState<ProviderAdminItem | null>(null);
  const [selectedCats, setSelectedCats] = useState<string[]>([]);

  const providersQuery = useQuery({
    queryKey: ['admin', 'providers'],
    queryFn: () => adminApi.getProviders(),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminApi.getCategories(),
  });

  const approvalMutation = useMutation({
    mutationFn: ({
      userId,
      status,
      categoryIds,
    }: {
      userId: string;
      status: ProviderApprovalStatus;
      categoryIds?: string[];
    }) => adminApi.updateProviderApproval(userId, status, categoryIds),
    onSuccess: () => {
      setEditingProvider(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });

  const openCategoryEditor = (prov: ProviderAdminItem) => {
    setEditingProvider(prov);
    setSelectedCats(prov.categories.map((c) => c.id));
  };

  const toggleCat = (id: string) => {
    setSelectedCats((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const items = providersQuery.data?.items ?? [];

  return (
    <AdminLayout title="Service Providers">
      {providersQuery.isLoading ? (
        <SkeletonCard count={3} />
      ) : providersQuery.isError ? (
        <ErrorState
          message={providersQuery.error.message}
          onRetry={() => providersQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No service providers registered"
          description="Technicians registered in this apartment will appear here for approval and category assignment."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Provider</th>
                  <th className="px-5 py-3.5">Assigned Categories</th>
                  <th className="px-5 py-3.5">Rating</th>
                  <th className="px-5 py-3.5">Approval</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((p) => (
                  <tr
                    key={p.user_id}
                    onClick={() => navigate(`/manager/providers/preview?id=${p.user_id}`)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#14243A] hover:text-[#087F82]">
                        {p.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.email} {p.phone ? `· ${p.phone}` : ''}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {p.categories.length ? (
                          p.categories.map((c) => (
                            <span
                              key={c.id}
                              className="text-xs bg-slate-100 border border-slate-200 rounded-[8px] px-2 py-0.5 text-slate-700"
                            >
                              {c.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400">No categories assigned</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {p.average_rating ? (
                        <div className="flex items-center gap-1.5">
                          <RatingStars value={p.average_rating} />
                          <span className="text-xs font-semibold text-[#14243A] tabular-nums">
                            {p.average_rating.toFixed(1)} ({p.rating_count ?? 0})
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No ratings yet</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-[10px] border text-xs font-semibold capitalize ${
                          BADGE[p.approval_status]
                        }`}
                      >
                        {p.approval_status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        <ActionButton variant="secondary" onClick={() => openCategoryEditor(p)}>
                          Categories
                        </ActionButton>
                        {p.approval_status !== 'approved' && (
                          <ActionButton
                            loading={approvalMutation.isPending}
                            onClick={() =>
                              approvalMutation.mutate({ userId: p.user_id, status: 'approved' })
                            }
                          >
                            <Check className="w-4 h-4" aria-hidden />
                            Approve
                          </ActionButton>
                        )}
                        {p.approval_status === 'approved' && (
                          <ActionButton
                            variant="secondary"
                            loading={approvalMutation.isPending}
                            onClick={() =>
                              approvalMutation.mutate({ userId: p.user_id, status: 'suspended' })
                            }
                          >
                            <PauseCircle className="w-4 h-4" aria-hidden />
                            Suspend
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

      {editingProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-[14px] max-w-md w-full p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-[#14243A]">
              Assign Categories &mdash; {editingProvider.full_name}
            </h2>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {categoriesQuery.data?.map((cat) => (
                <label
                  key={cat.id}
                  className="flex items-center gap-3 p-2.5 rounded-[10px] border border-slate-200 cursor-pointer hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={selectedCats.includes(cat.id)}
                    onChange={() => toggleCat(cat.id)}
                    className="w-4 h-4 accent-[#087F82]"
                  />
                  <span className="text-sm font-medium text-[#14243A]">{cat.name}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton variant="secondary" onClick={() => setEditingProvider(null)}>
                Cancel
              </ActionButton>
              <ActionButton
                loading={approvalMutation.isPending}
                onClick={() =>
                  approvalMutation.mutate({
                    userId: editingProvider.user_id,
                    status: editingProvider.approval_status,
                    categoryIds: selectedCats,
                  })
                }
              >
                Save Categories
              </ActionButton>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};
