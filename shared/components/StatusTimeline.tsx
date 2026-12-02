import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { CheckCircle2, Clock, UserCheck, Wrench } from 'lucide-react';
import type { ComplaintStatus, StatusHistoryItem } from '../types/api';

const STEP_META: Record<
  ComplaintStatus,
  { label: string; Icon: LucideIcon }
> = {
  pending: { label: 'Submitted (Pending)', Icon: Clock },
  accepted: { label: 'Accepted by Provider', Icon: UserCheck },
  in_progress: { label: 'Work In Progress', Icon: Wrench },
  completed: { label: 'Completed', Icon: CheckCircle2 },
};

const ORDER: ComplaintStatus[] = ['pending', 'accepted', 'in_progress', 'completed'];

export const StatusTimeline: React.FC<{
  currentStatus: ComplaintStatus;
  history: StatusHistoryItem[];
}> = ({ currentStatus, history }) => {
  const currentIdx = ORDER.indexOf(currentStatus);
  const historyByStatus = new Map<ComplaintStatus, StatusHistoryItem>();
  history.forEach((h) => historyByStatus.set(h.new_status, h));

  return (
    <ol className="space-y-4" aria-label="Complaint progress timeline">
      {ORDER.map((step, idx) => {
        const reached = idx <= currentIdx;
        const entry = historyByStatus.get(step);
        const { label, Icon } = STEP_META[step];

        return (
          <li key={step} className="relative flex gap-3">
            {idx < ORDER.length - 1 && (
              <span
                className={`absolute left-[15px] top-8 bottom-[-16px] w-0.5 ${
                  idx < currentIdx ? 'bg-[#087F82]' : 'bg-slate-200'
                }`}
                aria-hidden
              />
            )}
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${
                reached
                  ? 'bg-[#087F82] border-[#087F82] text-white'
                  : 'bg-white border-slate-300 text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="pt-0.5 min-w-0 flex-1">
              <p
                className={`text-sm font-semibold ${
                  reached ? 'text-[#14243A]' : 'text-slate-400'
                }`}
              >
                {label}
              </p>
              {entry ? (
                <div className="mt-0.5 text-xs text-slate-600 space-y-0.5">
                  <p>
                    By <span className="font-medium text-slate-800">{entry.actor_name}</span>{' '}
                    &middot;{' '}
                    <span className="tabular-nums">
                      {new Date(entry.created_at).toLocaleString()}
                    </span>
                  </p>
                  {entry.remarks && (
                    <p className="text-slate-700 bg-slate-50 border border-slate-200 rounded-[8px] px-2.5 py-1.5 mt-1">
                      {entry.remarks}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Awaiting step</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
