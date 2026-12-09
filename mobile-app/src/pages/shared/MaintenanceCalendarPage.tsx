import React from 'react';
import { Calendar, Clock, MapPin, Tag, Wrench } from 'lucide-react';
import { PriorityBadge } from '@shared/components/PriorityBadge';
import { EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';
import { useQuery } from '@tanstack/react-query';

export const MaintenanceCalendarPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ['maintenance', 'schedules'],
    queryFn: () => mobileApi.getMaintenanceSchedules(),
  });

  const schedules = query.data ?? [];

  return (
    <MobileLayout title={t('calendarTitle')} unreadCount={unreadCount}>
      <section className="bg-[#14243A] text-white rounded-[14px] p-4 shadow-sm space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-teal-200 uppercase tracking-wider">
          <Calendar className="w-4 h-4" aria-hidden />
          {t('preventiveTag')}
        </div>
        <p className="text-xs text-slate-200 leading-relaxed">{t('calendarSubtitle')}</p>
      </section>

      {query.isLoading ? (
        <SkeletonCard count={3} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : schedules.length === 0 ? (
        <EmptyState title={t('noSchedules')} description={t('calendarSubtitle')} />
      ) : (
        <div className="space-y-3">
          {schedules.map((s) => {
            const dueDate = new Date(s.next_run_at);
            return (
              <article
                key={s.id}
                className="bg-white border border-slate-200 rounded-[14px] p-4 shadow-sm flex items-start gap-3.5"
              >
                <div className="w-14 shrink-0 rounded-[12px] bg-[#E6F4F4] border border-[#087F82]/20 py-2 text-center">
                  <div className="text-[10px] font-bold uppercase text-[#087F82]">
                    {dueDate.toLocaleString(undefined, { month: 'short' })}
                  </div>
                  <div className="text-xl font-bold text-[#14243A] tabular-nums leading-tight">
                    {dueDate.getDate()}
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#087F82]">
                      <Wrench className="w-3 h-3" aria-hidden />
                      {s.frequency}
                    </span>
                    <PriorityBadge priority={s.priority} />
                  </div>
                  <h2 className="text-sm font-bold text-[#14243A]">{s.title}</h2>
                  <p className="text-xs text-slate-600">{s.description}</p>
                  <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 text-[#087F82] font-medium">
                      <Tag className="w-3 h-3" aria-hidden />
                      {s.category_name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" aria-hidden />
                      {s.location_label}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" aria-hidden />
                      {t('nextDueLabel')}: {dueDate.toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </MobileLayout>
  );
};
