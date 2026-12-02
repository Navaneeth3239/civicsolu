import React from 'react';
import { Clock, MapPin, Tag } from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { StatusChip } from '@shared/components/StatusChip';
import type { ComplaintSummary } from '@shared/types/api';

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
  const formattedDate = new Date(complaint.created_at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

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
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {complaint.complaint_code}
            </span>
            <PriorityBadge priority={complaint.priority} />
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
        </div>

        {complaint.assigned_provider_name && (
          <p className="text-xs text-slate-600 pt-1 border-t border-slate-100">
            Assigned to{' '}
            <span className="font-semibold text-[#14243A]">{complaint.assigned_provider_name}</span>
          </p>
        )}
      </div>

      {footerAction && <div className="pt-1 border-t border-slate-100">{footerAction}</div>}
    </article>
  );
};
