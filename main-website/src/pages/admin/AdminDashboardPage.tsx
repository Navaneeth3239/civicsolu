import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { StatusChip } from '@shared/components/StatusChip';
import { ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

export const AdminDashboardPage: React.FC = () => {
  const dashQuery = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => adminApi.getDashboard(),
  });

  const recentQuery = useQuery({
    queryKey: ['admin', 'complaints', 'recent'],
    queryFn: () => adminApi.getComplaints({ page: 1, page_size: 5 }),
  });

  const m = dashQuery.data;

  return (
    <AdminLayout title="Operations Dashboard">
      {dashQuery.isLoading ? (
        <SkeletonCard count={2} />
      ) : dashQuery.isError ? (
        <ErrorState message={dashQuery.error.message} onRetry={() => dashQuery.refetch()} />
      ) : m ? (
        <>
          {/* KPI Summary Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Total Complaints</span>
                <ClipboardList className="w-4 h-4 text-[#14243A]" aria-hidden />
              </div>
              <div className="mt-2 text-3xl font-bold text-[#14243A] tabular-nums">
                {m.total_complaints}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {m.verified_residents_count} verified residents
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Pending Acceptance</span>
                <Clock className="w-4 h-4 text-amber-600" aria-hidden />
              </div>
              <div className="mt-2 text-3xl font-bold text-amber-700 tabular-nums">
                {m.pending_count}
              </div>
              <p className="text-xs text-slate-500 mt-1">Awaiting eligible provider</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Active Repairs</span>
                <Wrench className="w-4 h-4 text-indigo-600" aria-hidden />
              </div>
              <div className="mt-2 text-3xl font-bold text-indigo-700 tabular-nums">
                {m.accepted_count + m.in_progress_count}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {m.approved_providers_count} approved providers
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <span>Completed</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden />
              </div>
              <div className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">
                {m.completed_count}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {m.avg_resolution_hours !== null && m.avg_resolution_hours !== undefined
                  ? `Avg ${m.avg_resolution_hours} hrs resolution`
                  : 'No completed durations yet'}
              </p>
            </div>
          </section>

          {(m.escalated_count ?? 0) > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-[12px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-red-900">
                <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" aria-hidden />
                <span>
                  <strong>{m.escalated_count}</strong> escalated complaint(s) exceeded SLA acceptance
                  timers (Urgent 30m, High 2h, Medium 24h).
                </span>
              </div>
              <Link
                to="/admin/complaints?status=pending"
                className="text-xs font-semibold text-red-700 hover:underline"
              >
                Inspect Pending Queue
              </Link>
            </div>
          )}

          {m.pending_approvals_count > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-[12px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm text-amber-900">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" aria-hidden />
                <span>
                  <strong>{m.pending_approvals_count}</strong> account approval(s) waiting for
                  administrator review.
                </span>
              </div>
              <div className="flex gap-3 text-xs font-semibold">
                <Link to="/admin/residents" className="text-[#087F82] hover:underline">
                  Review Residents
                </Link>
                <Link to="/admin/providers" className="text-[#087F82] hover:underline">
                  Review Providers
                </Link>
              </div>
            </div>
          )}

          {/* Real Data Charts */}
          <section className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-[#14243A]">Status Distribution</h2>
              <div className="space-y-3">
                {m.by_status.map((row) => {
                  const pct =
                    m.total_complaints > 0
                      ? Math.round((row.count / m.total_complaints) * 100)
                      : 0;
                  return (
                    <div key={row.status} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <StatusChip status={row.status} compact />
                        <span className="font-semibold text-[#14243A] tabular-nums">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#087F82]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-[#14243A]">Requests by Category</h2>
              {m.by_category.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  Category breakdown will populate once complaints are submitted.
                </p>
              ) : (
                <div className="space-y-3">
                  {m.by_category.map((cat) => {
                    const pct =
                      m.total_complaints > 0
                        ? Math.round((cat.count / m.total_complaints) * 100)
                        : 0;
                    return (
                      <div key={cat.category_id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-medium">
                          <span className="text-[#14243A]">{cat.category_name}</span>
                          <span className="tabular-nums text-slate-600">{cat.count}</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#14243A]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      ) : null}

      {/* Recent Complaints Preview */}
      <section className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#14243A]">Recent Complaints</h2>
          <Link
            to="/admin/complaints"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F82] hover:underline"
          >
            Open full monitor <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </div>

        {recentQuery.isLoading ? (
          <div className="p-4">
            <SkeletonCard count={2} />
          </div>
        ) : !recentQuery.data?.items.length ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No maintenance complaints recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Code</th>
                  <th className="px-6 py-3">Title</th>
                  <th className="px-6 py-3">Category</th>
                  <th className="px-6 py-3">Location</th>
                  <th className="px-6 py-3">Provider</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentQuery.data.items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-semibold text-xs text-slate-600 tabular-nums">
                      {c.complaint_code}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-[#14243A]">{c.title}</td>
                    <td className="px-6 py-3.5 text-slate-600">{c.category_name}</td>
                    <td className="px-6 py-3.5 text-slate-600">{c.location_label}</td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {c.assigned_provider_name ?? 'Unassigned'}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusChip status={c.status} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminLayout>
  );
};
