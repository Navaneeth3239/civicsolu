import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { SuperAdminLayout } from '../../components/SuperAdminLayout';
import { superAdminApi } from '../../lib/api';

export const SuperAdminProvidersPage: React.FC = () => {
  const [aptFilter, setAptFilter] = useState('');

  const aptsQuery = useQuery({
    queryKey: ['super-admin', 'apartments'],
    queryFn: superAdminApi.getApartments,
  });

  const provQuery = useQuery({
    queryKey: ['super-admin', 'all-providers', aptFilter],
    queryFn: () => superAdminApi.getAllProviders(aptFilter || undefined),
  });

  return (
    <SuperAdminLayout title="All Service Providers">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            Read-only directory of service providers across all apartments.
          </p>
          <select
            value={aptFilter}
            onChange={(e) => setAptFilter(e.target.value)}
            aria-label="Filter by apartment"
            className="min-h-[40px] px-3 rounded-[10px] border border-slate-300 bg-white text-sm"
          >
            <option value="">All Apartments</option>
            {aptsQuery.data?.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.code})
              </option>
            ))}
          </select>
        </div>

        {provQuery.isLoading ? (
          <SkeletonCard count={3} />
        ) : provQuery.error ? (
          <ErrorState
            message={
              provQuery.error instanceof Error
                ? provQuery.error.message
                : 'Unable to load service providers.'
            }
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Trades</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {provQuery.data?.items.map((p) => (
                  <tr key={p.user_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#14243A]">{p.full_name}</div>
                      <div className="text-xs text-slate-500">{p.email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.categories.map((c) => c.name).join(', ') || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize font-semibold text-[#087F82]">
                      {p.approval_status}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums">
                      {p.average_rating ?? '—'} ({p.rating_count ?? 0})
                    </td>
                  </tr>
                ))}
                {provQuery.data?.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">
                      No service providers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SuperAdminLayout>
  );
};
