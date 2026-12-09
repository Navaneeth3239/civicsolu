import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RatingStars } from '@shared/components/RatingStars';
import { EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { ComplaintCard } from '../../components/ComplaintCard';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

export const ProviderTasksPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [tab, setTab] = useState<'active' | 'completed'>('active');

  const tasksQuery = useQuery({
    queryKey: ['provider', 'tasks', 'all'],
    queryFn: () => mobileApi.getProviderTasks(),
  });

  const feedbackQuery = useQuery({
    queryKey: ['provider', 'feedback'],
    queryFn: () => mobileApi.getProviderFeedback(),
    enabled: tab === 'completed',
  });

  const items = tasksQuery.data?.items ?? [];
  const visible = items.filter((item) =>
    tab === 'active'
      ? item.status === 'accepted' || item.status === 'in_progress'
      : item.status === 'completed',
  );

  return (
    <MobileLayout title={t('myAssignedTasksTitle')} unreadCount={unreadCount}>
      <div className="grid grid-cols-2 gap-2 bg-slate-200/70 p-1 rounded-[12px]" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'active'}
          onClick={() => setTab('active')}
          className={`min-h-[40px] rounded-[10px] text-sm font-semibold transition-colors ${
            tab === 'active' ? 'bg-white text-[#14243A] shadow-sm' : 'text-slate-600'
          }`}
        >
          {t('activeLabel')} ({items.filter((i) => i.status !== 'completed').length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'completed'}
          onClick={() => setTab('completed')}
          className={`min-h-[40px] rounded-[10px] text-sm font-semibold transition-colors ${
            tab === 'completed' ? 'bg-white text-[#14243A] shadow-sm' : 'text-slate-600'
          }`}
        >
          {t('completedLabel')} ({items.filter((i) => i.status === 'completed').length})
        </button>
      </div>

      {tasksQuery.isLoading ? (
        <SkeletonCard count={3} />
      ) : tasksQuery.isError ? (
        <ErrorState message={tasksQuery.error.message} onRetry={() => tasksQuery.refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={tab === 'active' ? 'No active tasks' : 'No completed tasks yet'}
          description={
            tab === 'active'
              ? 'Accept an available request from the Requests tab to start working.'
              : 'Completed maintenance jobs will appear in your history here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {visible.map((task) => (
            <ComplaintCard
              key={task.id}
              complaint={task}
              onClick={() => navigate(`/provider/tasks/${task.id}`)}
            />
          ))}
        </div>
      )}

      {tab === 'completed' && (feedbackQuery.data?.items.length ?? 0) > 0 && (
        <section className="space-y-2.5 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Recent Resident Ratings &amp; Notes
          </h2>
          <div className="space-y-2.5">
            {feedbackQuery.data?.items.map((fb) => (
              <button
                key={fb.id}
                type="button"
                onClick={() => navigate(`/provider/tasks/${fb.complaint_id}`)}
                className="w-full text-left bg-white border border-slate-200 rounded-[12px] p-4 shadow-sm space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#14243A]">{fb.resident_name}</span>
                  <div className="flex items-center gap-1.5">
                    <RatingStars value={fb.rating} />
                    <span className="text-xs font-bold text-[#14243A] tabular-nums">
                      {fb.rating}/5
                    </span>
                  </div>
                </div>
                {fb.comment && <p className="text-xs text-slate-600">{fb.comment}</p>}
              </button>
            ))}
          </div>
        </section>
      )}
    </MobileLayout>
  );
};
