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
  const activeTasks = tasks.filter((tItem) => tItem.status === 'accepted' || tItem.status === 'in_progress');
  const completedCount = tasks.filter((tItem) => tItem.status === 'completed').length;
  const availableCount = availableQuery.data?.total ?? 0;

  return (
    <MobileLayout unreadCount={unreadCount}>
      <section className="bg-[#14243A] text-white rounded-[14px] p-5 shadow-sm space-y-4">
        <div>
          <p className="text-xs font-medium text-teal-200 uppercase tracking-wider">
            {t('approvedProvider')}
          </p>
          <h1 className="text-xl font-bold mt-0.5">{user?.full_name}</h1>
          <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-amber-200">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" aria-hidden />
            <span className="tabular-nums font-semibold">
              {user?.average_rating ? `${user.average_rating.toFixed(1)} / 5` : 'No ratings yet'}
            </span>
            {user?.rating_count ? (
              <span className="text-slate-300">({user.rating_count} reviews)</span>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {user?.eligible_categories.map((cat) => (
              <span
                key={cat.id}
                className="text-[11px] font-medium bg-white/10 border border-white/15 rounded-[8px] px-2 py-0.5 text-slate-100"
              >
                {cat.name}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <ActionButton fullWidth onClick={() => navigate('/provider/requests')}>
            <Radio className="w-4 h-4" aria-hidden />
            {t('viewAvailableBtn')} ({availableCount})
          </ActionButton>
          <ActionButton
            variant="secondary"
            fullWidth
            onClick={() => navigate('/provider/calendar')}
            className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs"
          >
            <Calendar className="w-4 h-4" aria-hidden />
            {t('maintenanceCalendarBtn')}
          </ActionButton>
        </div>
      </section>

      {onEnablePush && pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
        <div className="bg-[#E6F4F4] border border-[#087F82]/30 rounded-[12px] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <BellRing className="w-4 h-4 text-[#087F82] shrink-0 mt-0.5" aria-hidden />
            <p className="text-xs text-[#14243A] leading-snug">{t('pushAlertsHint')}</p>
          </div>
          <ActionButton onClick={() => void onEnablePush()} className="shrink-0 text-xs">
            {t('pushAlertsEnableBtn')}
          </ActionButton>
        </div>
      )}

      <section className="grid grid-cols-3 gap-2.5">
        <div className="bg-white border border-slate-200 rounded-[12px] p-3 text-center shadow-sm">
          <div className="text-xl font-bold tabular-nums text-amber-700">{availableCount}</div>
          <div className="text-xs font-medium text-slate-600 mt-0.5">{t('availableLabel')}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-[12px] p-3 text-center shadow-sm">
          <div className="text-xl font-bold tabular-nums text-indigo-700">{activeTasks.length}</div>
          <div className="text-xs font-medium text-slate-600 mt-0.5">{t('activeLabel')}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-[12px] p-3 text-center shadow-sm">
          <div className="text-xl font-bold tabular-nums text-emerald-700">{completedCount}</div>
          <div className="text-xs font-medium text-slate-600 mt-0.5">{t('completedLabel')}</div>
        </div>
      </section>

      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#14243A] uppercase tracking-wide flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-[#087F82]" aria-hidden />
            {t('activeTasksTitle')}
          </h2>
          <Link
            to="/provider/tasks"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F82]"
          >
            {t('allTasksLink')} <ArrowRight className="w-3.5 h-3.5" aria-hidden />
          </Link>
        </div>

        {tasksQuery.isLoading ? (
          <SkeletonCard count={2} />
        ) : tasksQuery.isError ? (
          <ErrorState message={tasksQuery.error.message} onRetry={() => tasksQuery.refetch()} />
        ) : activeTasks.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-[12px] p-5 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-slate-400 mx-auto" aria-hidden />
            <p className="text-sm text-slate-600">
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
