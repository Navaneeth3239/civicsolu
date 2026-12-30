import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, X } from 'lucide-react';
import type { ManagerApprovalStatus } from '@shared/types/api';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { SuperAdminLayout } from '../../components/SuperAdminLayout';
import { superAdminApi } from '../../lib/api';

export const SuperAdminManagersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ManagerApprovalStatus | ''>('');
  const [selectedManagerId, setSelectedManagerId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const managersQuery = useQuery({
    queryKey: ['super-admin', 'managers', filter],
    queryFn: () =>
      superAdminApi.getManagers(filter ? { approval_status: filter } : undefined),
  });

  const previewQuery = useQuery({
    queryKey: ['super-admin', 'manager-preview', selectedManagerId],
    queryFn: () => superAdminApi.getManagerPreview(selectedManagerId!),
    enabled: Boolean(selectedManagerId),
  });

  const approvalMutation = useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: ManagerApprovalStatus }) =>
      superAdminApi.updateManagerApproval(userId, status),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Action failed.'),
  });

  return (
    <SuperAdminLayout title="Apartment Managers">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(['', 'pending', 'approved', 'rejected', 'suspended'] as const).map((st) => (
              <button
                key={st || 'all'}
                type="button"
                onClick={() => setFilter(st)}
                className={`px-3.5 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                  filter === st
                    ? 'bg-[#14243A] text-white border-[#14243A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All Managers'}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && <ErrorState message={errorMsg} />}

        {managersQuery.isLoading ? (
          <SkeletonCard count={3} />
        ) : managersQuery.error ? (
          <ErrorState
            message={
              managersQuery.error instanceof Error
                ? managersQuery.error.message
                : 'Unable to load managers.'
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Manager</th>
                  <th className="px-4 py-3">Apartment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {managersQuery.data?.items.map((m) => (
                  <tr key={m.user_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#14243A]">{m.full_name}</div>
                      <div className="text-xs text-slate-500">
                        {m.email} {m.phone ? `· ${m.phone}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#14243A]">{m.apartment_name}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {m.apartment_code} · {m.apartment_city}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-[8px] text-xs font-semibold capitalize ${
                          m.approval_status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : m.approval_status === 'pending'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {m.approval_status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-2">
                        <ActionButton
                          variant="secondary"
                          onClick={() => setSelectedManagerId(m.user_id)}
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden />
                          Activity
                        </ActionButton>
                        {m.approval_status !== 'approved' && (
                          <ActionButton
                            onClick={() =>
                              approvalMutation.mutate({ userId: m.user_id, status: 'approved' })
                            }
                            loading={approvalMutation.isPending}
                          >
                            Approve
                          </ActionButton>
                        )}
                        {m.approval_status === 'pending' && (
                          <ActionButton
                            variant="danger"
                            onClick={() =>
                              approvalMutation.mutate({ userId: m.user_id, status: 'rejected' })
                            }
                            loading={approvalMutation.isPending}
                          >
                            Reject
                          </ActionButton>
                        )}
                        {m.approval_status === 'approved' && (
                          <ActionButton
                            variant="danger"
                            onClick={() =>
                              approvalMutation.mutate({ userId: m.user_id, status: 'suspended' })
                            }
                            loading={approvalMutation.isPending}
                          >
                            Suspend
                          </ActionButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {managersQuery.data?.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">
                      No Apartment Managers found for this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Activity Modal */}
      {selectedManagerId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-[14px] max-w-xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-[#14243A]">Manager Activity</h2>
              <button
                type="button"
                onClick={() => setSelectedManagerId(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Close activity"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {previewQuery.isLoading ? (
              <SkeletonCard count={2} />
            ) : previewQuery.data ? (
              <div className="space-y-4 text-sm">
                <div className="bg-[#F5F7FA] rounded-[10px] p-4 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <p className="text-lg font-bold text-[#14243A]">
                      {previewQuery.data.residents_count}
                    </p>
                    <p className="text-xs text-slate-500">Residents</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-[#14243A]">
                      {previewQuery.data.providers_count}
                    </p>
                    <p className="text-xs text-slate-500">Providers</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-[#14243A]">
                      {previewQuery.data.total_complaints}
                    </p>
                    <p className="text-xs text-slate-500">Complaints</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase text-slate-500">Recent Actions</h3>
                  {previewQuery.data.timeline.length === 0 ? (
                    <p className="text-xs text-slate-500">No status history actions recorded.</p>
                  ) : (
                    previewQuery.data.timeline.map((t) => (
                      <div key={t.id} className="border border-slate-200 rounded-[10px] p-3 text-xs">
                        <p className="font-semibold text-[#14243A]">
                          {t.complaint_code}: {t.complaint_title}
                        </p>
                        <p className="text-slate-600">
                          {t.old_status ?? 'new'} → {t.new_status}{' '}
                          {t.remarks ? `· "${t.remarks}"` : ''}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
};
