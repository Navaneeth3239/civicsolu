import React from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  Star,
  ThumbsUp,
} from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { RatingStars } from '@shared/components/RatingStars';
import { StatusChip } from '@shared/components/StatusChip';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

function buildWhatsAppUrl(phone: string, email: string, name: string): string {
  const digits = phone.replace(/\D/g, '');
  const formatted = digits.length === 10 ? `91${digits}` : digits;
  const text = encodeURIComponent(
    `Hello ${name}, regarding your CivicSolu Resident account (${email}).`,
  );
  return `https://wa.me/${formatted}?text=${text}`;
}

export const AdminResidentPreviewPage: React.FC = () => {
  const { id: paramId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const residentId = paramId || searchParams.get('id') || '';

  const previewQuery = useQuery({
    queryKey: ['admin', 'resident-preview', residentId],
    queryFn: () => adminApi.getResidentPreview(residentId),
    enabled: Boolean(residentId),
  });

  const data = previewQuery.data;

  return (
    <AdminLayout title="Resident Activity Preview">
      <div className="flex items-center justify-between gap-3">
        <ActionButton variant="secondary" onClick={() => navigate('/manager/residents')}>
          <ArrowLeft className="w-4 h-4" aria-hidden />
          Back to Residents
        </ActionButton>
      </div>

      {!residentId ? (
        <EmptyState
          title="No resident selected"
          description="Choose a resident from the Resident Directory to preview their full activity."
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
          {/* Resident Profile Header */}
          <section className="bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-bold text-[#14243A]">{data.resident.full_name}</h2>
                <span className="inline-flex px-2.5 py-0.5 rounded-[10px] border text-xs font-semibold capitalize bg-emerald-50 text-emerald-800 border-emerald-200">
                  {data.resident.verification_status}
                </span>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-slate-400" aria-hidden />
                  {data.resident.email}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-4 h-4 text-slate-400" aria-hidden />
                  {data.resident.phone || '—'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#087F82]" aria-hidden />
                  {data.resident.block_name} &middot; Unit {data.resident.unit_number}
                </span>
              </div>
              <p className="text-xs text-slate-400 tabular-nums">
                Joined {new Date(data.resident.created_at).toLocaleString()}
              </p>
            </div>

            {data.resident.phone && (
              <a
                href={buildWhatsAppUrl(
                  data.resident.phone,
                  data.resident.email,
                  data.resident.full_name,
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                <MessageCircle className="w-4 h-4" aria-hidden />
                Message on WhatsApp
              </a>
            )}
          </section>

          {/* Activity KPIs */}
          <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              { label: 'Submitted', value: data.stats.total_submitted, Icon: ClipboardList },
              { label: 'Pending', value: data.stats.pending_count, Icon: Clock },
              { label: 'Active', value: data.stats.active_count, Icon: Clock },
              { label: 'Completed', value: data.stats.completed_count, Icon: CheckCircle2 },
              { label: 'Confirmed', value: data.stats.confirmed_count, Icon: CheckCircle2 },
              { label: 'Reopened', value: data.stats.reopened_count, Icon: RotateCcw },
              { label: 'Me Too Votes', value: data.stats.me_too_count, Icon: ThumbsUp },
              { label: 'Ratings Given', value: data.stats.feedback_count, Icon: Star },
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

          {/* Complaints Submitted */}
          <section className="bg-white border border-slate-200 rounded-[14px] shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#14243A]">
                Complaints Submitted ({data.complaints_submitted.length})
              </h3>
            </div>
            {data.complaints_submitted.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No complaints submitted by this resident yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Code</th>
                      <th className="px-5 py-3">Issue</th>
                      <th className="px-5 py-3">Priority</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Provider</th>
                      <th className="px-5 py-3">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.complaints_submitted.map((c) => (
                      <tr
                        key={c.id}
                        onClick={() => navigate(`/manager/complaints?highlight=${c.id}`)}
                        className="hover:bg-slate-50 cursor-pointer"
                      >
                        <td className="px-5 py-3.5 font-semibold text-[#14243A] tabular-nums">
                          {c.complaint_code}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-[#14243A]">{c.title}</div>
                          <div className="text-xs text-slate-500">
                            {c.category_name} &middot; {c.location_label}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <PriorityBadge priority={c.priority} />
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusChip status={c.status} compact />
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {c.assigned_provider_name || 'Unassigned'}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                          {new Date(c.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Shared "Me too" Complaints Joined */}
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-[#14243A] flex items-center gap-2">
                <ThumbsUp className="w-4 h-4 text-[#087F82]" aria-hidden />
                Shared Issues Joined (&ldquo;Me too&rdquo;)
              </h3>
              {data.me_too_complaints.length === 0 ? (
                <p className="text-sm text-slate-500">No shared neighbor complaints endorsed yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.me_too_complaints.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => navigate(`/manager/complaints?highlight=${c.id}`)}
                      className="w-full text-left border border-slate-200 rounded-[10px] p-3 hover:bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-500 tabular-nums">
                          {c.complaint_code} &middot; {c.category_name}
                        </div>
                        <div className="text-sm font-semibold text-[#14243A]">{c.title}</div>
                      </div>
                      <StatusChip status={c.status} compact />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Feedback Given */}
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h3 className="text-base font-bold text-[#14243A] flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" aria-hidden />
                Ratings &amp; Feedback Given
              </h3>
              {data.feedback_given.length === 0 ? (
                <p className="text-sm text-slate-500">No feedback submitted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.feedback_given.map((fb) => (
                    <div
                      key={fb.id}
                      className="border border-slate-200 rounded-[10px] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#14243A]">
                          Provider: {fb.provider_name}
                        </span>
                        <RatingStars value={fb.rating} />
                      </div>
                      {fb.comment && <p className="text-xs text-slate-600">{fb.comment}</p>}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Audit Timeline */}
          <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-[#14243A]">Recent Complaint Timeline Activity</h3>
            {data.recent_activity.length === 0 ? (
              <p className="text-sm text-slate-500">No timeline events recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recent_activity.map((act) => (
                  <div key={act.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-[#14243A]">
                        <span className="font-bold tabular-nums">{act.complaint_code}</span> &mdash;{' '}
                        {act.complaint_title}
                      </p>
                      <p className="text-xs text-slate-600">
                        {act.old_status ? `${act.old_status} → ` : ''}
                        <strong className="capitalize">{act.new_status.replace('_', ' ')}</strong> by{' '}
                        {act.actor_name}
                        {act.remarks ? ` · "${act.remarks}"` : ''}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {new Date(act.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </AdminLayout>
  );
};
