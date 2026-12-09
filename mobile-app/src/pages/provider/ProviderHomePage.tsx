import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BellRing, Calendar, CheckCircle2, Radio, Star, Wrench } from 'lucide-react';
import { ActionButton, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { ComplaintCard } from '../../components/ComplaintCard';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import type { PushPermissionState } from '../../hooks/usePushNotifications';
import { mobileApi } from '../../lib/api';

export const ProviderHomePage: React.FC<{
  unreadCount: number;
  pushPermission?: PushPermissionState;
  onEnablePush?: () => Promise<void>;
}> = ({ unreadCount, pushPermission = 'prompt', onEnablePush }) => {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  const availableQuery = useQuery({
    queryKey: ['provider', 'available', 'home'],
    queryFn: () => mobileApi.getProviderAvailable(),
  });

  const tasksQuery = useQuery({
    queryKey: ['provider', 'tasks', 'home'],
    queryFn: () => mobileApi.getProviderTasks(),
  });

  const tasks = tasksQuery.data?.items ?? [];
  const activeTasks = tasks.filter(
    (tItem) => tItem.status === 'accepted' || tItem.status === 'in_progress',
  );
  const completedCount = tasks.filter((tItem) => tItem.status === 'completed').length;
  const availableCount = availableQuery.data?.total ?? 0;

  return (
    <MobileLayout unreadCount={unreadCount}>
      {/* Glass Poster Hero */}
      <section className="g-panel p-5 space-y-4">
        <div>
          <p className="text-[11px] font-semibold text-[#B7F26B] uppercase tracking-wider">
            {t('approvedProvider')}
          </p>
          <h1 className="text-[24px] font-medium leading-tight text-[#F4FBEA] mt-1">
            {user?.full_name}
          </h1>
          <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-[#FFE27A]">
            <Star className="w-3.5 h-3.5 fill-[#FFE27A] text-[#FFE27A]" aria-hidden />
            <span className="tabular-nums font-semibold">
              {user?.average_rating ? `${user.average_rating.toFixed(1)} / 5` : 'No ratings yet'}
            </span>
            {user?.rating_count ? (
              <span className="text-[#D5E3C2]">({user.rating_count} reviews)</span>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {user?.eligible_categories.map((cat) => (
              <span
                key={cat.id}
                className="text-[11px] font-medium bg-white/15 border border-white/25 rounded-full px-2.5 py-0.5 text-[#F4FBEA]"
              >
                {cat.name}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <ActionButton
            fullWidth
            onClick={() => navigate('/provider/requests')}
            className="g-cta"
          >
            <Radio className="w-4 h-4" aria-hidden />
            {t('viewAvailableBtn')} ({availableCount})
          </ActionButton>
          <button
            type="button"
            onClick={() => navigate('/provider/calendar')}
            className="g-btn-secondary w-full min-h-[42px] px-4 flex items-center justify-center gap-2 text-xs font-medium"
          >
            <Calendar className="w-4 h-4 text-[#B7F26B]" aria-hidden />
            {t('maintenanceCalendarBtn')}
          </button>
        </div>
      </section>

      {onEnablePush && pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
        <div className="g-card p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <BellRing className="w-4 h-4 text-[#FFE27A] shrink-0 mt-0.5" aria-hidden />
            <p className="text-xs text-[#D5E3C2] leading-snug">{t('pushAlertsHint')}</p>
          </div>
          <ActionButton onClick={() => void onEnablePush()} className="g-cta shrink-0 text-xs">
            {t('pushAlertsEnableBtn')}
          </ActionButton>
        </div>
      )}

      {/* Summary Glass Tiles */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="g-card p-3 text-center">
          <div className="text-xl font-bold tabular-nums text-[#FFE27A]">{availableCount}</div>
          <div className="text-xs font-medium text-[#D5E3C2] mt-0.5">{t('availableLabel')}</div>
        </div>
        <div className="g-card p-3 text-center">
          <div className="text-xl font-bold tabular-nums text-sky-200">{activeTasks.length}</div>
          <div className="text-xs font-medium text-[#D5E3C2] mt-0.5">{t('activeLabel')}</div>
        </div>
        <div className="g-card p-3 text-center">
          <div className="text-xl font-bold tabular-nums text-[#B7F26B]">{completedCount}</div>
          <div className="text-xs font-medium text-[#D5E3C2] mt-0.5">{t('completedLabel')}</div>
        </div>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold text-[#D5E3C2] uppercase tracking-wider flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-[#B7F26B]" aria-hidden />
            {t('activeTasksTitle')}
          </h2>
          <Link
            to="/provider/tasks"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B7F26B]"
          >
            {t('allTasksLink')} <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </div>

        {tasksQuery.isLoading ? (
          <SkeletonCard count={2} />
        ) : tasksQuery.isError ? (
          <ErrorState message={tasksQuery.error.message} onRetry={() => tasksQuery.refetch()} />
        ) : activeTasks.length === 0 ? (
          <div className="g-card p-5 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-[#B7F26B] mx-auto" aria-hidden />
            <p className="text-sm text-[#D5E3C2]">
              No active tasks right now. Check <strong>{t('availableRequestsTitle')}</strong> to
              accept new work.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeTasks.slice(0, 3).map((task) => (
              <ComplaintCard
                key={task.id}
                complaint={task}
                onClick={() => navigate(`/provider/tasks/${task.id}`)}
              />
            ))}
          </div>
        )}
      </section>
    </MobileLayout>
  );
};
