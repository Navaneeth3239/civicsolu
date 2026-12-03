import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, MapPin, Phone, Tag, UserCheck } from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { RatingStars } from '@shared/components/RatingStars';
import { StatusChip } from '@shared/components/StatusChip';
import { StatusTimeline } from '@shared/components/StatusTimeline';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { mobileApi } from '../../lib/api';

export const ResidentComplaintDetailPage: React.FC<{ unreadCount: number }> = ({
  unreadCount,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['complaint', id],
    queryFn: () => mobileApi.getComplaintDetail(id!),
    enabled: Boolean(id),
  });

  const feedbackMutation = useMutation({
    mutationFn: () => mobileApi.submitComplaintFeedback(id!, rating, comment.trim()),
    onMutate: () => setFeedbackError(null),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
    },
    onError: (err) => {
      setFeedbackError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    },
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
                Service Provider Completion Note
              </h2>
              <p className="text-sm text-emerald-950">{detailQuery.data.completion_notes}</p>
            </section>
          )}

          {detailQuery.data.status === 'completed' && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Rate &amp; Review Completed Work
              </h2>
              {detailQuery.data.feedback ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <RatingStars value={detailQuery.data.feedback.rating} size="md" />
                    <span className="text-sm font-bold text-[#14243A] tabular-nums">
                      {detailQuery.data.feedback.rating} / 5
                    </span>
                  </div>
                  {detailQuery.data.feedback.comment && (
                    <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-[10px] p-3">
                      {detailQuery.data.feedback.comment}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    Submitted {new Date(detailQuery.data.feedback.created_at).toLocaleString()}
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    feedbackMutation.mutate();
                  }}
                  className="space-y-3"
                >
                  {feedbackError && (
                    <div
                      role="alert"
                      className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2 text-xs text-red-800"
                    >
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
                      <span>{feedbackError}</span>
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium text-[#14243A] mb-1">
                      How was {detailQuery.data.assigned_provider?.full_name ?? 'the service provider'}&apos;s work?
                    </p>
                    <RatingStars value={rating} onChange={setRating} size="md" />
                  </div>
                  <div>
                    <label
                      htmlFor="resident-feedback-note"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Feedback Note (Optional)
                    </label>
                    <textarea
                      id="resident-feedback-note"
                      rows={3}
                      maxLength={1000}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share details on timeliness, cleanliness, or quality of repair."
                      className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
                    />
                  </div>
                  <ActionButton type="submit" loading={feedbackMutation.isPending} fullWidth>
                    {feedbackMutation.isPending ? 'Submitting Rating...' : 'Submit Rating & Feedback'}
                  </ActionButton>
                </form>
              )}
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
