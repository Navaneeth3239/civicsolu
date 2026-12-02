import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { ComplaintStatus } from '@shared/types/api';
import { MobileLayout } from '../../components/MobileLayout';
import { ComplaintCard } from '../../components/ComplaintCard';
import { mobileApi } from '../../lib/api';

const FILTERS: Array<{ label: string; value: ComplaintStatus | 'all' }> = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Completed', value: 'completed' },
];

export const ResidentComplaintsPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>('all');
  const [search, setSearch] = useState('');

  const query = useQuery({
    queryKey: ['complaints', 'me', statusFilter, search],
    queryFn: () =>
      mobileApi.getMyComplaints({
        status: statusFilter === 'all' ? undefined : statusFilter,
        search: search.trim() || undefined,
      }),
  });

  return (
    <MobileLayout title="My Complaints" unreadCount={unreadCount}>
      <div className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code or title..."
            aria-label="Search complaints"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-[10px] border border-slate-300 bg-white text-sm focus:border-[#087F82] focus:outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter by status">
          {FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(f.value)}
                className={`min-h-[38px] px-3.5 rounded-[10px] text-xs font-semibold whitespace-nowrap border transition-colors ${
                  active
                    ? 'bg-[#14243A] text-white border-[#14243A]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {query.isLoading ? (
        <SkeletonCard count={3} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState
          title="No complaints found"
          description="Try clearing your filters or submit a new maintenance issue."
          action={
            <ActionButton onClick={() => navigate('/resident/report')}>
              Report Complaint
            </ActionButton>
          }
        />
      ) : (
        <div className="space-y-3">
          {query.data.items.map((item) => (
            <ComplaintCard
              key={item.id}
              complaint={item}
              onClick={() => navigate(`/resident/complaints/${item.id}`)}
            />
          ))}
        </div>
      )}
    </MobileLayout>
  );
};
