import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Mail,
  Phone,
  RotateCcw,
  Star,
  Wrench,
} from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { RatingStars } from '@shared/components/RatingStars';
import { StatusChip } from '@shared/components/StatusChip';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

export const AdminProviderPreviewPage: React.FC = () => {
  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const providerId = paramId || searchParams.get('id') || '';

  const previewQuery = useQuery({
    queryKey: ['admin', 'provider-preview', providerId],
    queryFn: () => adminApi.getProviderPreview(providerId),
    enabled: Boolean(providerId),
  });

  const data = previewQuery.data;

  return (
    <AdminLayout title="Service Provider Activity Preview">
      <div>
        <ActionButton variant="secondary" onClick={() => navigate('/manager/providers')}>
          <ArrowLeft className="w-4 h-4" aria-hidden />
          Back to Service Providers
        </ActionButton>
      </div>

      {!providerId ? (
        <EmptyState
          title="No service provider selected"
          description="Choose a technician from Service Providers to view their job history and ratings."
        />
      ) : previewQuery.isLoading ? (
        <SkeletonCard count={3} />
      ) : previewQuery.isError ? (
        <ErrorState
          message={previewQuery.error.message}
          onRetry={() => previewQuery.refetch()}
        />
      ) : data ? (
        <div className="space-y-6">
          {/* Provider Header */}
          <section className="bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-bold text-[#14243A]">{data.provider.full_name}</h2>
                <span className="inline-flex px-2.5 py-0.5 rounded-[10px] border text-xs font-semibold capitalize bg-emerald-50 text-emerald-800 border-emerald-200">
                  {data.provider.approval_status}
                </span>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-slate-400" aria-hidden />
                  {data.provider.email}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-4 h-4 text-slate-400" aria-hidden />
                  {data.provider.phone || '—'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {data.provider.categories.map((cat) => (
                  <span
                    key={cat.id}
                    className="text-xs font-medium bg-slate-100 border border-slate-200 rounded-[8px] px-2.5 py-0.5 text-[#14243A]"
                  >
                    {cat.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-[12px] px-4 py-3 text-right">
              <div className="text-xs font-semibold text-slate-500 uppercase">Average Rating</div>
              <div className="mt-1 flex items-center justify-end gap-2">
                {data.stats.average_rating ? (
                  <>
                    <RatingStars value={data.stats.average_rating} size="md" />
                    <span className="text-lg font-bold text-[#14243A] tabular-nums">
                      {data.stats.average_rating.toFixed(1)} ({data.stats.rating_count})
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-slate-400">No ratings yet</span>
                )}
              </div>
            </div>
          </section>

          {/* Provider KPIs */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Total Assigned', value: data.stats.total_assigned, Icon: Wrench },
              { label: 'Active Jobs', value: data.stats.active_count, Icon: Clock },
              { label: 'Completed', value: data.stats.completed_count, Icon: CheckCircle2 },
              { label: 'Resident Confirmed', value: data.stats.confirmed_count, Icon: CheckCircle2 },
              { label: 'Reopened', value: data.stats.reopened_count, Icon: RotateCcw },
              {
                label: 'Avg Hours',
                value:
                  data.stats.avg_resolution_hours !== null &&
                  data.stats.avg_resolution_hours !== undefined
                    ? `${data.stats.avg_resolution_hours}h`
                    : '—',
                Icon: Star,
              },
            ].map((k) => (
              <div
                key={k.label}
                className="bg-white border border-slate-200 rounded-[12px] p-3.5 shadow-sm"
              >
                <div className="text-[11px] font-semibold text-slate-500 uppercase">{k.label}</div>
                <div className="mt-1 text-2xl font-bold text-[#14243A] tabular-nums">{k.value}</div>
              </div>
            ))}
          </section>

          {/* Assigned Jobs */}
          <section className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-[#14243A]">
                Job History ({data.assigned_jobs.length})
              </h3>
            </div>
            {data.assigned_jobs.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No jobs accepted by this provider yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Code</th>
                      <th className="px-5 py-3">Task</th>
                      <th className="px-5 py-3">Priority</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Resident Check</th>
                      <th className="px-5 py-3">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.assigned_jobs.map((job) => (
                      <tr
                        key={job.id}
                        onClick={() => navigate(`/manager/complaints?highlight=${job.id}`)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="px-5 py-3.5 font-semibold text-[#14243A] tabular-nums">
                          {job.complaint_code}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[#14243A]">{job.title}</div>
                          <div className="text-xs text-slate-500">
                            {job.category_name} &middot; {job.location_label}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <PriorityBadge priority={job.priority} />
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusChip status={job.status} compact />
                        </td>
                        <td className="px-5 py-3.5 text-xs">
                          {job.resident_confirmed_at ? (
                            <span className="text-emerald-700 font-semibold">Confirmed</span>
                          ) : (job.reopen_count ?? 0) > 0 ? (
                            <span className="text-amber-700 font-semibold">
                              Reopened ({job.reopen_count})
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                          {new Date(job.updated_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Resident Ratings Received */}
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-[#14243A] flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" aria-hidden />
                Resident Ratings &amp; Reviews Received
              </h3>
              {data.feedback_received.length === 0 ? (
                <p className="text-sm text-slate-500">No resident ratings received yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.feedback_received.map((fb) => (
                    <div
                      key={fb.id}
                      className="border border-slate-200 rounded-[10px] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#14243A]">
                          {fb.resident_name}
                        </span>
                        <RatingStars value={fb.rating} />
                      </div>
                      {fb.comment && <p className="text-xs text-slate-600">{fb.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Work Actions */}
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-[#14243A]">Action Log</h3>
              {data.recent_activity.length === 0 ? (
                <p className="text-sm text-slate-500">No work log entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recent_activity.map((act) => (
                    <div key={act.id} className="py-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#14243A] tabular-nums">
                          {act.complaint_code} &mdash; {act.complaint_title}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {new Date(act.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Moved to{' '}
                        <strong className="capitalize">{act.new_status.replace('_', ' ')}</strong>
                        {act.remarks ? ` · "${act.remarks}"` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </AdminLayout>
  );
};
