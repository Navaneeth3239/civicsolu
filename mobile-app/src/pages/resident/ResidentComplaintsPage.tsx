import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ThumbsUp, Users } from 'lucide-react';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import type { ComplaintStatus } from '@shared/types/api';
import { MobileLayout } from '../../components/MobileLayout';
import { ComplaintCard } from '../../components/ComplaintCard';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

export const ResidentComplaintsPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialScope = searchParams.get('scope') === 'all' ? 'all' : 'mine';
  const [scope, setScope] = useState<'mine' | 'all'>(initialScope);
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [votingId, setVotingId] = useState<string | null>(null);

  useEffect(() => {
    const param = searchParams.get('scope');
    if (param === 'all' && scope !== 'all') setScope('all');
  }, [searchParams, scope]);

  const filters: Array<{ label: string; value: ComplaintStatus | 'all' }> = [
    { label: t('all'), value: 'all' },
    { label: t('statusPending'), value: 'pending' },
    { label: t('statusAccepted'), value: 'accepted' },
    { label: t('statusInProgress'), value: 'in_progress' },
    { label: t('statusCompleted'), value: 'completed' },
  ];

  const query = useQuery({
    queryKey: ['complaints', scope, statusFilter, search],
    queryFn: () =>
      scope === 'all'
        ? mobileApi.getApartmentComplaints({
            status: statusFilter === 'all' ? undefined : statusFilter,
            search: search.trim() || undefined,
          })
        : mobileApi.getMyComplaints({
            status: statusFilter === 'all' ? undefined : statusFilter,
            search: search.trim() || undefined,
          }),
  });

  const meTooMutation = useMutation({
    mutationFn: (id: string) => mobileApi.toggleMeToo(id),
    onMutate: (id) => setVotingId(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['complaints'] });
    },
    onSettled: () => setVotingId(null),
  });

  const switchScope = (next: 'mine' | 'all') => {
    setScope(next);
    setSearchParams(next === 'all' ? { scope: 'all' } : {});
  };

  return (
    <MobileLayout
      title={scope === 'all' ? t('allComplaintsTab') : t('myComplaintsTab')}
      unreadCount={unreadCount}
    >
      <div className="space-y-3">
        {/* My Complaints vs All Complaints Toggle */}
        <div className="grid grid-cols-2 gap-2 bg-slate-200/70 p-1 rounded-[12px]" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'mine'}
            onClick={() => switchScope('mine')}
            className={`min-h-[40px] rounded-[10px] text-xs font-semibold transition-colors ${
              scope === 'mine' ? 'bg-white text-[#14243A] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t('myComplaintsTab')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === 'all'}
            onClick={() => switchScope('all')}
            className={`min-h-[40px] rounded-[10px] text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
              scope === 'all' ? 'bg-white text-[#14243A] shadow-sm' : 'text-slate-600'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-[#087F82]" aria-hidden />
            {t('allComplaintsBtn')}
          </button>
        </div>

        {scope === 'all' && (
          <div className="bg-[#E6F4F4] border border-[#087F82]/25 rounded-[12px] px-3.5 py-2.5 text-xs text-[#14243A]">
            {t('sharedIssueHint')}
          </div>
        )}

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-[10px] border border-slate-300 bg-white text-sm focus:border-[#087F82] focus:outline-none"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter by status">
          {filters.map((f) => {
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
          title={t('noComplaintsFound')}
          description={t('noComplaintsDesc')}
          action={
            <ActionButton onClick={() => navigate('/resident/report')}>
              {t('reportComplaintTitle')}
            </ActionButton>
          }
        />
      ) : (
        <div className="space-y-3">
          {query.data.items.map((item) => {
            const count = item.me_too_count ?? 0;
            const showMeToo = scope === 'all' && item.is_own_complaint === false;
            return (
              <ComplaintCard
                key={item.id}
                complaint={item}
                onClick={() => navigate(`/resident/complaints/${item.id}`)}
                footerAction={
                  scope === 'all' ? (
                    <div className="flex items-center justify-between gap-2 pt-2">
                      <span className="text-xs text-slate-500 tabular-nums">
                        {item.is_own_complaint
                          ? t('yourReport')
                          : `${count} ${t('neighborsAffected')}`}
                      </span>
                      {showMeToo && (
                        <button
                          type="button"
                          disabled={votingId === item.id}
                          onClick={() => meTooMutation.mutate(item.id)}
                          className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-[10px] text-xs font-semibold border transition-colors ${
                            item.has_me_too
                              ? 'bg-[#087F82] text-white border-[#087F82]'
                              : 'bg-slate-50 text-[#14243A] border-slate-200 hover:border-[#087F82]'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" aria-hidden />
                          {item.has_me_too ? t('meTooJoined') : t('meToo')}
                          {count > 0 ? ` (${count})` : ''}
                        </button>
                      )}
                    </div>
                  ) : undefined
                }
              />
            );
          })}
        </div>
      )}
    </MobileLayout>
  );
};
