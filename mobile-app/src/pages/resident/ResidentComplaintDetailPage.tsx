import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Phone,
  RotateCcw,
  Tag,
  ThumbsUp,
  UserCheck,
} from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { RatingStars } from '@shared/components/RatingStars';
import { StatusChip } from '@shared/components/StatusChip';
import { StatusTimeline } from '@shared/components/StatusTimeline';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

export const ResidentComplaintDetailPage: React.FC<{ unreadCount: number }> = ({
  unreadCount,
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reassign, setReassign] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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

  const meTooMutation = useMutation({
    mutationFn: () => mobileApi.toggleMeToo(id!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: () => mobileApi.confirmComplaint(id!),
    onMutate: () => setActionError(null),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Could not confirm fix.'),
  });

  const reopenMutation = useMutation({
    mutationFn: () => mobileApi.reopenComplaint(id!, reopenReason.trim(), reassign),
    onMutate: () => setActionError(null),
    onSuccess: async () => {
      setReopenOpen(false);
      setReopenReason('');
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Could not reopen issue.'),
  });

  const detail = detailQuery.data;
  const isOwner = detail?.is_own_complaint !== false;

  return (
    <MobileLayout unreadCount={unreadCount}>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 min-h-[44px] px-2 -ml-2 text-sm font-medium text-slate-600 hover:text-[#14243A]"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden />
        {t('back')}
      </button>

      {detailQuery.isLoading ? (
        <SkeletonCard count={2} />
      ) : detailQuery.isError ? (
        <ErrorState
          message={detailQuery.error.message}
          onRetry={() => detailQuery.refetch()}
        />
      ) : detail ? (
        <div className="space-y-4">
          <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-500 tabular-nums">
                  {detail.complaint_code}
                </span>
                <PriorityBadge priority={detail.priority} />
              </div>
              <StatusChip status={detail.status} />
            </div>

            <h1 className="text-lg font-bold text-[#14243A]">{detail.title}</h1>
            <p className="text-sm text-slate-700 leading-relaxed">{detail.description}</p>

            <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-[#087F82]">
                <Tag className="w-3.5 h-3.5" aria-hidden />
                {detail.category_name}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden />
                {detail.location_label}
              </span>
            </div>

            {/* Shared issue "Me too" action for neighbors */}
            {!isOwner && (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-600 tabular-nums">
                  {detail.me_too_count ?? 0} {t('neighborsAffected')}
                </span>
                <ActionButton
                  variant={detail.has_me_too ? 'primary' : 'secondary'}
                  loading={meTooMutation.isPending}
                  onClick={() => meTooMutation.mutate()}
                >
                  <ThumbsUp className="w-4 h-4" aria-hidden />
                  {detail.has_me_too ? t('meTooJoined') : t('meToo')}
                  {(detail.me_too_count ?? 0) > 0 ? ` (${detail.me_too_count})` : ''}
                </ActionButton>
              </div>
            )}
          </section>

          {detail.assigned_provider && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm space-y-1.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-[#087F82]" aria-hidden />
                {t('assignedProviderLabel')}
              </h2>
              <p className="text-sm font-bold text-[#14243A]">
                {detail.assigned_provider.full_name}
              </p>
              {detail.assigned_provider.phone && (
                <p className="text-xs text-slate-600 inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" aria-hidden />
                  {detail.assigned_provider.phone}
                </p>
              )}
            </section>
          )}

          {detail.completion_notes && (
            <section className="bg-emerald-50 border border-emerald-200 rounded-[14px] p-4 space-y-1">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                {t('completionNoteLabel')}
              </h2>
              <p className="text-sm text-emerald-950">{detail.completion_notes}</p>
            </section>
          )}

          {/* Resident Confirmation & Reopen on Completed Own Complaints */}
          {isOwner && detail.status === 'completed' && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {t('confirmOrReopenTitle')}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">{t('confirmOrReopenDesc')}</p>
                </div>
                {detail.resident_confirmed_at && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-[8px] px-2.5 py-1">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
                    {t('fixConfirmedBadge')}
                  </span>
                )}
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-[10px] p-3 flex items-start gap-2 text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
                  <span>{actionError}</span>
                </div>
              )}

              {!detail.resident_confirmed_at && !reopenOpen && (
                <div className="grid grid-cols-2 gap-2.5">
                  <ActionButton
                    loading={confirmMutation.isPending}
                    onClick={() => confirmMutation.mutate()}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden />
                    {confirmMutation.isPending ? t('confirmingBtn') : t('confirmFixBtn')}
                  </ActionButton>
                  <ActionButton variant="secondary" onClick={() => setReopenOpen(true)}>
                    <RotateCcw className="w-4 h-4" aria-hidden />
                    {t('reopenIssueBtn')}
                  </ActionButton>
                </div>
              )}

              {reopenOpen && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (reopenReason.trim().length < 3) {
                      setActionError('Please explain why you are reopening this issue.');
                      return;
                    }
                    reopenMutation.mutate();
                  }}
                  className="space-y-3 pt-2 border-t border-slate-100"
                >
                  <div>
                    <label
                      htmlFor="reopen-reason"
                      className="block text-xs font-semibold text-[#14243A] mb-1"
                    >
                      {t('reopenReasonLabel')}
                    </label>
                    <textarea
                      id="reopen-reason"
                      rows={3}
                      required
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      placeholder={t('reopenReasonPlaceholder')}
                      className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reassign}
                      onChange={(e) => setReassign(e.target.checked)}
                      className="w-4 h-4 accent-[#087F82]"
                    />
                    <span>{t('reassignCheckbox')}</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <ActionButton
                      variant="secondary"
                      onClick={() => setReopenOpen(false)}
                      disabled={reopenMutation.isPending}
                    >
                      {t('cancel')}
                    </ActionButton>
                    <ActionButton type="submit" loading={reopenMutation.isPending}>
                      {t('submitReopenBtn')}
                    </ActionButton>
                  </div>
                </form>
              )}
            </section>
          )}

          {isOwner && detail.status === 'completed' && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('rateWorkTitle')}
              </h2>
              {detail.feedback ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <RatingStars value={detail.feedback.rating} size="md" />
                    <span className="text-sm font-bold text-[#14243A] tabular-nums">
                      {detail.feedback.rating} / 5
                    </span>
                  </div>
                  {detail.feedback.comment && (
                    <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-[10px] p-3">
                      {detail.feedback.comment}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    Submitted {new Date(detail.feedback.created_at).toLocaleString()}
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
                      How was {detail.assigned_provider?.full_name ?? 'the service provider'}&apos;s work?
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
                    {feedbackMutation.isPending ? 'Submitting Rating...' : t('submitRatingBtn')}
                  </ActionButton>
                </form>
              )}
            </section>
          )}

          {detail.attachments.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('attachmentsTitle')}
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {detail.attachments.map((att) =>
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
              {t('statusTimelineTitle')}
            </h2>
            <StatusTimeline currentStatus={detail.status} history={detail.history} />
          </section>
        </div>
      ) : null}
    </MobileLayout>
  );
};
