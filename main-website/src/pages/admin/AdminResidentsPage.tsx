import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { VerificationStatus } from '@shared/types/api';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

const BADGE: Record<VerificationStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  verified: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
};

export const AdminResidentsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const residentsQuery = useQuery({
    queryKey: ['admin', 'residents'],
    queryFn: () => adminApi.getResidents(),
  });

  const verifyMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: VerificationStatus }) =>
      adminApi.verifyResident(id, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'residents'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    },
  });

  const items = residentsQuery.data?.items ?? [];

  return (
    <AdminLayout title="Resident Directory">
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
          description="Residents assigned to this apartment will appear here for unit verification."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Resident</th>
                  <th className="px-5 py-3.5">Block &amp; Unit</th>
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r) => (
                  <tr key={r.user_id}>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-[#14243A]">{r.full_name}</div>
                      <div className="text-xs text-slate-500">{r.email}</div>
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {r.block_name} &middot; Unit {r.unit_number}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{r.phone || '—'}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-[10px] border text-xs font-semibold capitalize ${
                          BADGE[r.verification_status]
                        }`}
                      >
                        {r.verification_status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex gap-2">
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
    </AdminLayout>
  );
};
