import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Phone, Tag, UserCheck } from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { StatusChip } from '@shared/components/StatusChip';
import { StatusTimeline } from '@shared/components/StatusTimeline';
import { ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { mobileApi } from '../../lib/api';

export const ResidentComplaintDetailPage: React.FC<{ unreadCount: number }> = ({
  unreadCount,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const detailQuery = useQuery({
    queryKey: ['complaint', id],
    queryFn: () => mobileApi.getComplaintDetail(id!),
    enabled: Boolean(id),
  });

  return (
    <MobileLayout unreadCount={unreadCount}>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-sm font-medium text-slate-600 hover:text-[#14243A]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden />
        Back
      </button>

      {detailQuery.isLoading ? (
        <SkeletonCard count={2} />
      ) : detailQuery.isError ? (
        <ErrorState
          message={detailQuery.error.message}
          onRetry={() => detailQuery.refetch()}
        />
      ) : detailQuery.data ? (
        <div className="space-y-4">
          <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 tabular-nums">
                  {detailQuery.data.complaint_code}
                </span>
                <PriorityBadge priority={detailQuery.data.priority} />
              </div>
              <StatusChip status={detailQuery.data.status} />
            </div>

            <h1 className="text-lg font-bold text-[#14243A]">{detailQuery.data.title}</h1>
            <p className="text-sm text-slate-700 leading-relaxed">{detailQuery.data.description}</p>

            <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-[#087F82]">
                <Tag className="w-3.5 h-3.5" aria-hidden />
                {detailQuery.data.category_name}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden />
                {detailQuery.data.location_label}
              </span>
            </div>
          </section>

          {detailQuery.data.assigned_provider && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm space-y-1.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#087F82]" aria-hidden />
                Assigned Service Provider
              </h2>
              <p className="text-sm font-bold text-[#14243A]">
                {detailQuery.data.assigned_provider.full_name}
              </p>
              {detailQuery.data.assigned_provider.phone && (
                <p className="text-xs text-slate-600 inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" aria-hidden />
                  {detailQuery.data.assigned_provider.phone}
                </p>
              )}
            </section>
          )}

          {detailQuery.data.completion_notes && (
            <section className="bg-emerald-50 border border-emerald-200 rounded-[14px] p-4 space-y-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Completion Summary
              </h2>
              <p className="text-sm text-emerald-950">{detailQuery.data.completion_notes}</p>
            </section>
          )}

          {detailQuery.data.attachments.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Attachments
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {detailQuery.data.attachments.map((att) =>
                  att.signed_url ? (
                    <a
                      key={att.id}
                      href={att.signed_url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-[10px] overflow-hidden border border-slate-200"
                    >
                      <img
                        src={att.signed_url}
                        alt={att.attachment_type.replace('_', ' ')}
                        className="w-full h-28 object-cover"
                      />
                    </a>
                  ) : null,
                )}
              </div>
            </section>
          )}

          <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Status Timeline
            </h2>
            <StatusTimeline
              currentStatus={detailQuery.data.status}
              history={detailQuery.data.history}
            />
          </section>
        </div>
      ) : null}
    </MobileLayout>
  );
};
