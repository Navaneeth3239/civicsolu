import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { CheckCircle2, Clock, UserCheck, Wrench } from 'lucide-react';
import type { ComplaintStatus } from '../types/api';

interface StatusConfig {
  label: string;
  classes: string;
  Icon: LucideIcon;
}

const STATUS_MAP: Record<ComplaintStatus, StatusConfig> = {
  pending: {
    label: 'Pending',
    classes: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    Icon: Clock,
  },
  accepted: {
    label: 'Accepted',
    classes: 'bg-[#DBEAFE] text-[#1D4ED8] border-[#BFDBFE]',
    Icon: UserCheck,
  },
  in_progress: {
    label: 'In Progress',
    classes: 'bg-[#E0E7FF] text-[#4338CA] border-[#C7D2FE]',
    Icon: Wrench,
  },
  completed: {
    label: 'Completed',
    classes: 'bg-[#D1FAE5] text-[#047857] border-[#A7F3D0]',
    Icon: CheckCircle2,
  },
};

export const StatusChip: React.FC<{ status: ComplaintStatus; compact?: boolean }> = ({
  status,
  compact = false,
}) => {
  const cfg = STATUS_MAP[status];
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[10px] border font-semibold whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      } ${cfg.classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden />
      <span>{cfg.label}</span>
    </span>
  );
};
