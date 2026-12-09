import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Camera, ListChecks, Megaphone } from 'lucide-react';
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
      {/* Poster Hero Card matching .g.hero */}
      <section className="g-panel p-5 space-y-4">
        <div>
          <p className="text-[11px] font-semibold text-[#B7F26B] uppercase tracking-wider">
            {t('verifiedResident')}
            {user?.unit ? ` · ${user.unit.block_name} ${user.unit.unit_number}` : ''}
          </p>
          <h1 className="text-[26px] font-medium leading-[1.15] text-[#F4FBEA] mt-1">
            {t('helloPrefix')} {user?.full_name.split(' ')[0]}
          </h1>
          <p className="text-sm text-[#D5E3C2] mt-1">{t('appTaglineTitle')}</p>
        </div>

        <ActionButton
          fullWidth
          onClick={() => navigate('/resident/report')}
          className="g-cta"
        >
          <Camera className="w-5 h-5" aria-hidden />
          {t('reportIssueBtn')}
        </ActionButton>
      </section>

      {/* 2-Column Glass Shortcut Tiles matching .cats */}
      <section className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/resident/complaints?scope=all')}
          className="g-card p-3.5 text-left flex items-center gap-2.5 hover:bg-white/15 transition-colors"
        >
          <ListChecks className="w-5 h-5 text-[#B7F26B] shrink-0" aria-hidden />
          <span className="text-sm font-medium text-[#F4FBEA] truncate">{t('allComplaintsBtn')}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/resident/calendar')}
          className="g-card p-3.5 text-left flex items-center gap-2.5 hover:bg-white/15 transition-colors"
        >
          <Calendar className="w-5 h-5 text-[#B7F26B] shrink-0" aria-hidden />
          <span className="text-sm font-medium text-[#F4FBEA] truncate">
            {t('maintenanceCalendarBtn')}
          </span>
        </button>
      </section>

      {/* Glass Summary Tiles */}
      <section aria-label="Complaint summary" className="grid grid-cols-3 gap-2.5">
        {[
          { label: t('pendingLabel'), value: pendingCount, color: 'text-[#FFE27A]' },
          { label: t('activeLabel'), value: activeCount, color: 'text-sky-200' },
          { label: t('completedLabel'), value: completedCount, color: 'text-[#B7F26B]' },
        ].map((stat) => (
          <div key={stat.label} className="g-card p-3 text-center">
            <div className={`text-xl font-bold tabular-nums ${stat.color}`}>{stat.value}</div>
            <div className="text-xs font-medium text-[#D5E3C2] mt-0.5">{stat.label}</div>
          </div>
        ))}
      </section>

      {/* Announcements Glass Panel */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold text-[#D5E3C2] uppercase tracking-wider">
            {t('announcementsTitle')}
          </h2>
          <Link to="/resident/announcements" className="text-xs font-semibold text-[#B7F26B]">
            {t('viewAll')}
          </Link>
        </div>
        {announcementsQuery.isLoading ? (
          <SkeletonCard count={1} />
        ) : announcementsQuery.data?.items.length ? (
          <div className="g-card p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FFE27A]">
              <Megaphone className="w-4 h-4" aria-hidden />
              <span>{announcementsQuery.data.items[0].title}</span>
            </div>
            <p className="text-xs text-[#D5E3C2] line-clamp-2">
              {announcementsQuery.data.items[0].content}
            </p>
          </div>
        ) : (
          <div className="g-card p-3.5 text-xs text-[#D5E3C2]">{t('noAnnouncements')}</div>
        )}
      </section>

      {/* Recent Complaints */}
      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold text-[#D5E3C2] uppercase tracking-wider">
            {t('recentComplaintsTitle')}
          </h2>
          <Link
            to="/resident/complaints?scope=all"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B7F26B]"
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
          <div className="g-card p-5 text-center text-sm text-[#D5E3C2]">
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
