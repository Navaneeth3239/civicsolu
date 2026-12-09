import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Camera, CheckCircle2, MapPin, Play, User } from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { RatingStars } from '@shared/components/RatingStars';
import { StatusChip } from '@shared/components/StatusChip';
import { StatusTimeline } from '@shared/components/StatusTimeline';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

export const ProviderTaskDetailPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [startRemarks, setStartRemarks] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');
  const [completionPhoto, setCompletionPhoto] = useState<File | null>(null);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['complaint', id],
    queryFn: () => mobileApi.getComplaintDetail(id!),
    enabled: Boolean(id),
  });

  const startMutation = useMutation({
    mutationFn: () => mobileApi.startComplaint(id!, startRemarks.trim() || undefined),
    onMutate: () => setActionError(null),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['provider'] });
    },
    onError: (err) => setActionError(err instanceof Error ? err.message : 'Unable to start work.'),
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      if (completionNotes.trim().length < 3) {
        throw new Error('Please enter a brief completion summary (at least 3 characters).');
      }
      if (completionPhoto) {
        await mobileApi.uploadAttachment(id!, completionPhoto, 'completion_photo');
      }
      return mobileApi.completeComplaint(id!, completionNotes.trim());
    },
    onMutate: () => setActionError(null),
    onSuccess: async () => {
      setConfirmComplete(false);
      await queryClient.invalidateQueries({ queryKey: ['complaint', id] });
      await queryClient.invalidateQueries({ queryKey: ['provider'] });
    },
    onError: (err) =>
      setActionError(err instanceof Error ? err.message : 'Unable to mark task completed.'),
  });

  const detail = detailQuery.data;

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
        <ErrorState message={detailQuery.error.message} onRetry={() => detailQuery.refetch()} />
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

            <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#087F82]" aria-hidden />
                <span className="font-medium text-slate-800">{detail.location_label}</span>
              </div>
              {detail.resident && (
                <div className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400" aria-hidden />
                  <span>
                    Resident: <strong>{detail.resident.full_name}</strong>
                    {detail.resident.unit_number ? ` (${detail.resident.unit_number})` : ''}
                  </span>
                </div>
              )}
            </div>
          </section>

          {actionError && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-[12px] p-3.5 flex items-start gap-2 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden />
              <span>{actionError}</span>
            </div>
          )}

          {detail.status === 'accepted' && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-[#14243A]">{t('readyToBeginWork')}</h2>
              <input
                type="text"
                value={startRemarks}
                onChange={(e) => setStartRemarks(e.target.value)}
                placeholder="Optional arrival or inspection note"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
              />
              <ActionButton
                fullWidth
                loading={startMutation.isPending}
                onClick={() => startMutation.mutate()}
              >
                <Play className="w-4 h-4" aria-hidden />
                {t('startWorkBtn')}
              </ActionButton>
            </section>
          )}

          {detail.status === 'in_progress' && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-[#14243A]">{t('completeServiceRequest')}</h2>
              <div>
                <label
                  htmlFor="completion-notes"
                  className="block text-xs font-semibold text-slate-600 mb-1"
                >
                  Work &amp; Resolution Summary (Required)
                </label>
                <textarea
                  id="completion-notes"
                  rows={3}
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Describe the repair completed and verification checks."
                  className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm focus:border-[#087F82] focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-[10px] border border-dashed border-slate-300 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                <Camera className="w-4 h-4 text-[#087F82]" aria-hidden />
                <span>
                  {completionPhoto ? completionPhoto.name : 'Optional completion photo (JPG/PNG)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setCompletionPhoto(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>

              {!confirmComplete ? (
                <ActionButton
                  fullWidth
                  onClick={() => {
                    if (completionNotes.trim().length < 3) {
                      setActionError('Please enter completion notes before confirming.');
                      return;
                    }
                    setActionError(null);
                    setConfirmComplete(true);
                  }}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden />
                  {t('markCompletedBtn')}
                </ActionButton>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-[12px] p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-emerald-900">
                    Confirm this job is completely resolved? This will notify the resident and close
                    the request.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <ActionButton
                      variant="secondary"
                      onClick={() => setConfirmComplete(false)}
                      disabled={completeMutation.isPending}
                    >
                      Cancel
                    </ActionButton>
                    <ActionButton
                      loading={completeMutation.isPending}
                      onClick={() => completeMutation.mutate()}
                    >
                      Confirm Complete
                    </ActionButton>
                  </div>
                </div>
              )}
            </section>
          )}

          {detail.status === 'completed' && (
            <>
              {detail.completion_notes && (
                <section className="bg-emerald-50 border border-emerald-200 rounded-[14px] p-4 space-y-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    Your Completed Work Note
                  </h2>
                  <p className="text-sm text-emerald-950">{detail.completion_notes}</p>
                </section>
              )}

              <section className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Resident Rating &amp; Feedback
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
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Awaiting rating and feedback from the resident.
                  </p>
                )}
              </section>
            </>
          )}

          {detail.attachments.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Photos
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
                        alt={att.attachment_type}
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
            <StatusTimeline currentStatus={detail.status} history={detail.history} />
          </section>
        </div>
      ) : null}
    </MobileLayout>
  );
};
