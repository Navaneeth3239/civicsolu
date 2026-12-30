import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { SuperAdminLayout } from '../../components/SuperAdminLayout';
import { superAdminApi } from '../../lib/api';

export const SuperAdminAuditLogPage: React.FC = () => {
  const { data, isLoading, error } = useQuery({
    queryKey: ['super-admin', 'audit-logs'],
    queryFn: () => superAdminApi.getAuditLogs(),
  });

  return (
    <SuperAdminLayout title="Audit Log">
      {isLoading ? (
        <SkeletonCard count={3} />
      ) : error ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load audit logs.'}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data?.items.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-xs font-mono text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-semibold text-[#14243A]">{log.actor_email || '—'}</span>
                    <span className="text-slate-500"> ({log.actor_role})</span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono font-semibold text-[#087F82]">
                    {log.action}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {log.target_type} · {log.target_id}
                  </td>
                </tr>
              ))}
              {data?.items.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">
                    No audit actions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </SuperAdminLayout>
  );
};
