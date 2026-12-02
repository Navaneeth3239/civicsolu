import React from 'react';
import type { ComplaintPriority } from '../types/api';

const PRIORITY_MAP: Record<ComplaintPriority, { label: string; classes: string }> = {
  low: { label: 'Low', classes: 'bg-slate-100 text-slate-700 border-slate-200' },
  medium: { label: 'Medium', classes: 'bg-sky-50 text-sky-800 border-sky-200' },
  high: { label: 'High', classes: 'bg-orange-50 text-orange-800 border-orange-200' },
  urgent: { label: 'Urgent', classes: 'bg-red-50 text-red-800 border-red-200' },
};

export const PriorityBadge: React.FC<{ priority: ComplaintPriority }> = ({ priority }) => {
  const cfg = PRIORITY_MAP[priority];
  return (
    <span
      className={`inline-flex items-center rounded-[10px] border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
};
