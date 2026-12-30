import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Building2, CheckCircle2, ClipboardCheck, Star, Users, Wrench } from 'lucide-react';
import { ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { SuperAdminLayout } from '../../components/SuperAdminLayout';
import { superAdminApi } from '../../lib/api';

export const SuperAdminDashboardPage: React.FC = () => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['super-admin', 'dashboard'],
    queryFn: superAdminApi.getDashboard,
  });

  return (
    <SuperAdminLayout title="Super Admin Overview">
      {isLoading ? (
        <SkeletonCard count={4} />
      ) : error || !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load platform overview.'}
          onRetry={() => void refetch()}
        />
      ) : (
        <div className="space-y-6">
          {/* Totals */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Apartments</span>
                <Building2 className="w-4 h-4 text-[#087F82]" />
              </div>
              <p className="text-2xl font-bold text-[#14243A] mt-2 tabular-nums">
                {data.active_apartments} / {data.total_apartments}
              </p>
              <p className="text-xs text-slate-500 mt-1">Active complexes</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Manager Approvals</span>
                <ClipboardCheck className="w-4 h-4 text-[#087F82]" />
              </div>
              <p className="text-2xl font-bold text-[#14243A] mt-2 tabular-nums">
                {data.pending_managers_count}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Pending of {data.total_managers} total managers
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Users Across Platform</span>
                <Users className="w-4 h-4 text-[#087F82]" />
              </div>
              <p className="text-2xl font-bold text-[#14243A] mt-2 tabular-nums">
                {data.total_residents + data.total_providers}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {data.total_residents} residents · {data.total_providers} providers
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
                <span>Complaints &amp; SLA</span>
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-[#14243A] mt-2 tabular-nums">
                {data.total_complaints}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {data.overdue_complaints} overdue · avg{' '}
                {data.avg_resolution_hours != null ? `${data.avg_resolution_hours}h` : '—'}
              </p>
            </div>
          </div>

          {/* Summary Bar */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-[12px] p-4 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-[#14243A]">
                  {data.completed_complaints} Completed / {data.pending_complaints} Pending
                </p>
                <p className="text-slate-500">
                  {data.accepted_complaints} Accepted · {data.in_progress_complaints} In Progress
                </p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-[12px] p-4 flex items-center gap-3">
              <Star className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-[#14243A]">
                  Platform Avg Rating: {data.average_rating ?? '—'}
                </p>
                <p className="text-slate-500">Aggregated from resident feedback</p>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-[12px] p-4 flex items-center gap-3">
              <Wrench className="w-5 h-5 text-[#087F82] shrink-0" />
              <div className="text-xs">
                <p className="font-semibold text-[#14243A]">
                  Avg Resolution: {data.avg_resolution_hours ?? '—'} hrs
                </p>
                <p className="text-slate-500">Across all active complexes</p>
              </div>
            </div>
          </div>

          {/* Per-Apartment Table */}
          <div className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-[#14243A]">Per-Apartment Performance</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Apartment</th>
                    <th className="px-4 py-3">Manager</th>
                    <th className="px-4 py-3">Members</th>
                    <th className="px-4 py-3">Complaints (P / A / IP / C)</th>
                    <th className="px-4 py-3">Overdue</th>
                    <th className="px-4 py-3">Avg Hrs</th>
                    <th className="px-4 py-3">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.apartments.map((apt) => (
                    <tr key={apt.apartment_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#14243A]">{apt.apartment_name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {apt.apartment_code} · {apt.city} ·{' '}
                          <span className={apt.is_active ? 'text-emerald-700' : 'text-amber-700'}>
                            {apt.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {apt.manager_name ? (
                          <div>
                            <p className="font-semibold text-[#14243A]">{apt.manager_name}</p>
                            <p className="text-slate-500">{apt.manager_email}</p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {apt.residents_count} Res · {apt.providers_count} Prov
                      </td>
                      <td className="px-4 py-3 text-xs font-mono tabular-nums">
                        {apt.pending_count} / {apt.accepted_count} / {apt.in_progress_count} /{' '}
                        {apt.completed_count}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <span className={apt.overdue_count > 0 ? 'font-bold text-red-600' : 'text-slate-600'}>
                          {apt.overdue_count}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {apt.avg_resolution_hours ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {apt.average_rating ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
};
