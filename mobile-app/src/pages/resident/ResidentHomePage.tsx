import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, ListChecks, Megaphone, PlusCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { ComplaintCard } from '../../components/ComplaintCard';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

export const ResidentHomePage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  const complaintsQuery = useQuery({
    queryKey: ['complaints', 'me', 'recent'],
    queryFn: () => mobileApi.getMyComplaints({ page: 1 }),
  });

  const announcementsQuery = useQuery({
    queryKey: ['announcements', 'resident'],
    queryFn: () => mobileApi.getAnnouncements(),
  });

  const items = complaintsQuery.data?.items ?? [];
  const pendingCount = items.filter((c) => c.status === 'pending').length;
  const activeCount = items.filter((c) => c.status === 'accepted' || c.status === 'in_progress').length;
  const completedCount = items.filter((c) => c.status === 'completed').length;

  return (
    <MobileLayout unreadCount={unreadCount}>
      <section className="bg-[#14243A] text-white rounded-[14px] p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-teal-200 uppercase tracking-wider">
              {t('verifiedResident')}
            </p>
            <h1 className="text-xl font-bold mt-0.5">
              {t('helloPrefix')} {user?.full_name.split(' ')[0]}
            </h1>
            {user?.unit && (
              <p className="text-xs text-slate-300 mt-0.5">
                {user.unit.block_name} &middot; Unit {user.unit.unit_number}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <ActionButton
            fullWidth
            onClick={() => navigate('/resident/report')}
            className="bg-[#087F82] hover:bg-[#066669]"
          >
            <PlusCircle className="w-4 h-4" aria-hidden />
            {t('reportIssueBtn')}
          </ActionButton>

          <div className="grid grid-cols-2 gap-2">
            <ActionButton
              variant="secondary"
              onClick={() => navigate('/resident/complaints?scope=all')}
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs"
            >
              <ListChecks className="w-4 h-4" aria-hidden />
              {t('allComplaintsBtn')}
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={() => navigate('/resident/calendar')}
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs"
            >
              <Calendar className="w-4 h-4" aria-hidden />
              {t('maintenanceCalendarBtn')}
            </ActionButton>
          </div>
        </div>
      </section>

      <section aria-label="Complaint summary" className="grid grid-cols-3 gap-2.5">
        {[
          { label: t('pendingLabel'), value: pendingCount, color: 'text-amber-700' },
          { label: t('activeLabel'), value: activeCount, color: 'text-blue-700' },
          { label: t('completedLabel'), value: completedCount, color: 'text-emerald-700' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white border border-slate-200 rounded-[12px] p-3 text-center shadow-sm"
          >
            <div className={`text-xl font-bold tabular-nums ${stat.color}`}>{stat.value}</div>
            <div className="text-xs font-medium text-slate-600 mt-0.5">{stat.label}</div>
          </div>
        ))}
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#14243A] uppercase tracking-wide">
            {t('announcementsTitle')}
          </h2>
          <Link to="/resident/announcements" className="text-xs font-semibold text-[#087F82]">
            {t('viewAll')}
          </Link>
        </div>
        {announcementsQuery.isLoading ? (
          <SkeletonCard count={1} />
        ) : announcementsQuery.data?.items.length ? (
          <div className="bg-white border border-slate-200 rounded-[12px] p-4 shadow-sm space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#087F82]">
              <Megaphone className="w-4 h-4" aria-hidden />
              <span>{announcementsQuery.data.items[0].title}</span>
            </div>
            <p className="text-xs text-slate-600 line-clamp-2">
              {announcementsQuery.data.items[0].content}
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-[12px] p-3.5 text-xs text-slate-500">
            {t('noAnnouncements')}
          </div>
        )}
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#14243A] uppercase tracking-wide">
            {t('recentComplaintsTitle')}
          </h2>
          <Link
            to="/resident/complaints?scope=all"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F82]"
          >
            {t('allComplaintsBtn')} <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </div>

        {complaintsQuery.isLoading ? (
          <SkeletonCard count={2} />
        ) : complaintsQuery.isError ? (
          <ErrorState
            message={complaintsQuery.error.message}
            onRetry={() => complaintsQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-[12px] p-5 text-center text-sm text-slate-600">
            {t('noComplaintsYet')}
          </div>
        ) : (
          <div className="space-y-3">
            {items.slice(0, 3).map((c) => (
              <ComplaintCard
                key={c.id}
                complaint={c}
                onClick={() => navigate(`/resident/complaints/${c.id}`)}
              />
            ))}
          </div>
        )}
      </section>
    </MobileLayout>
  );
};
