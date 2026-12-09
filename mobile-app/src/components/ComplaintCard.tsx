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
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { StatusChip } from '@shared/components/StatusChip';
import type { ComplaintSummary } from '@shared/types/api';
import { useI18n } from '../contexts/I18nContext';

interface ComplaintCardProps {
  complaint: ComplaintSummary;
  onClick?: () => void;
  footerAction?: React.ReactNode;
}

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

  return (
    <article className="bg-white border border-slate-200 rounded-[12px] p-4 shadow-sm space-y-3">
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
        className={onClick ? 'cursor-pointer space-y-2.5 focus:outline-none' : 'space-y-2.5'}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {complaint.complaint_code}
            </span>
            <PriorityBadge priority={complaint.priority} />
            {complaint.is_preventive && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-teal-50 text-[#087F82] border border-teal-200 rounded-[8px] px-1.5 py-0.5">
                <Calendar className="w-3 h-3" aria-hidden />
                {t('preventiveTag')}
              </span>
            )}
            {complaint.escalated_at && complaint.status === 'pending' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 rounded-[8px] px-1.5 py-0.5">
                <AlertTriangle className="w-3 h-3" aria-hidden />
                {t('escalationWarning')}
              </span>
            )}
          </div>
          <StatusChip status={complaint.status} compact />
        </div>

        <h3 className="text-base font-semibold text-[#14243A] leading-snug">
          {complaint.title}
        </h3>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 font-medium text-[#087F82]">
            <Tag className="w-3.5 h-3.5" aria-hidden />
            {complaint.category_name}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden />
            {complaint.location_label}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden />
            {formattedDate}
          </span>
          {meTooCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[#087F82] font-semibold tabular-nums">
              <ThumbsUp className="w-3.5 h-3.5" aria-hidden />
              +{meTooCount}
            </span>
          )}
        </div>

        {(complaint.assigned_provider_name ||
          complaint.resident_confirmed_at ||
          (complaint.reopen_count ?? 0) > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs text-slate-600">
            {complaint.assigned_provider_name && (
              <p>
                Assigned to{' '}
                <span className="font-semibold text-[#14243A]">
                  {complaint.assigned_provider_name}
                </span>
              </p>
            )}
            <div className="flex items-center gap-2 ml-auto">
              {complaint.resident_confirmed_at && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
                  {t('fixConfirmedBadge')}
                </span>
              )}
              {(complaint.reopen_count ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                  <RotateCcw className="w-3 h-3" aria-hidden />
                  {t('reopenedCountBadge')} ({complaint.reopen_count})
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {footerAction && <div className="pt-1 border-t border-slate-100">{footerAction}</div>}
    </article>
  );
};
