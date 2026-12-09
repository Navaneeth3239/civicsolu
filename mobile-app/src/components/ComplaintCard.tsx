import React from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  RotateCcw,
  Tag,
  ThumbsUp,
} from 'lucide-react';
import type { ComplaintPriority, ComplaintStatus, ComplaintSummary } from '@shared/types/api';
import { useI18n } from '../contexts/I18nContext';

interface ComplaintCardProps {
  complaint: ComplaintSummary;
  onClick?: () => void;
  footerAction?: React.ReactNode;
}

const STATUS_PILL_STYLE: Record<ComplaintStatus, string> = {
  pending: 'bg-[#FFE27A] text-[#3A2E00]',
  accepted: 'bg-sky-200/90 text-slate-950',
  in_progress: 'bg-indigo-200/90 text-indigo-950',
  completed: 'bg-[#B7F26B] text-[#173300]',
};

const PRIO_PILL_STYLE: Record<ComplaintPriority, string> = {
  low: 'bg-white/15 text-[#D5E3C2] border-white/25',
  medium: 'bg-white/15 text-[#F4FBEA] border-white/30',
  high: 'bg-[#FFE27A]/25 text-[#FFE27A] border-[#FFE27A]/50',
  urgent: 'bg-red-400/25 text-red-100 border-red-300/60',
};

export const ComplaintCard: React.FC<ComplaintCardProps> = ({
  complaint,
  onClick,
  footerAction,
}) => {
  const { t } = useI18n();
  const formattedDate = new Date(complaint.created_at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const meTooCount = complaint.me_too_count ?? 0;

  const statusText: Record<ComplaintStatus, string> = {
    pending: t('statusPending'),
    accepted: t('statusAccepted'),
    in_progress: t('statusInProgress'),
    completed: t('statusCompleted'),
  };

  return (
    <article className="g-panel p-4 space-y-2.5">
      <div
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={
          onClick
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        className={onClick ? 'cursor-pointer space-y-2 focus:outline-none' : 'space-y-2'}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="text-xs font-medium text-[#D5E3C2] tabular-nums">
              {complaint.complaint_code}
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                PRIO_PILL_STYLE[complaint.priority]
              }`}
            >
              {complaint.priority}
            </span>
            {complaint.is_preventive && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-[#B7F26B]/20 text-[#B7F26B] border border-[#B7F26B]/40 rounded-full px-2 py-0.5">
                <Calendar className="w-3 h-3" aria-hidden />
                {t('preventiveTag')}
              </span>
            )}
            {complaint.escalated_at && complaint.status === 'pending' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-red-400/25 text-red-100 border border-red-300/50 rounded-full px-2 py-0.5">
                <AlertTriangle className="w-3 h-3" aria-hidden />
                {t('escalationWarning')}
              </span>
            )}
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
              STATUS_PILL_STYLE[complaint.status]
            }`}
          >
            {statusText[complaint.status]}
          </span>
        </div>

        <h3 className="text-[15px] font-medium text-[#F4FBEA] leading-snug">{complaint.title}</h3>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D5E3C2]">
          <span className="inline-flex items-center gap-1 font-medium text-[#B7F26B]">
            <Tag className="w-3.5 h-3.5" aria-hidden />
            {complaint.category_name}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#B7F26B]/80" aria-hidden />
            {complaint.location_label}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[#D5E3C2]/75" aria-hidden />
            {formattedDate}
          </span>
          {meTooCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[#FFE27A] font-semibold tabular-nums">
              <ThumbsUp className="w-3.5 h-3.5" aria-hidden />+{meTooCount}
            </span>
          )}
        </div>

        {(complaint.assigned_provider_name ||
          complaint.resident_confirmed_at ||
          (complaint.reopen_count ?? 0) > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/20 text-xs text-[#D5E3C2]">
            {complaint.assigned_provider_name && (
              <p>
                Assigned to{' '}
                <span className="font-semibold text-[#F4FBEA]">
                  {complaint.assigned_provider_name}
                </span>
              </p>
            )}
            <div className="flex items-center gap-2 ml-auto">
              {complaint.resident_confirmed_at && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B7F26B]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
                  {t('fixConfirmedBadge')}
                </span>
              )}
              {(complaint.reopen_count ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FFE27A]">
                  <RotateCcw className="w-3 h-3" aria-hidden />
                  {t('reopenedCountBadge')} ({complaint.reopen_count})
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {footerAction && <div className="pt-2 border-t border-white/20">{footerAction}</div>}
    </article>
  );
};
