import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { ComplaintCard } from '../../components/ComplaintCard';
import { mobileApi } from '../../lib/api';

export const ProviderTasksPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'active' | 'completed'>('active');

  const tasksQuery = useQuery({
    queryKey: ['provider', 'tasks', 'all'],
    queryFn: () => mobileApi.getProviderTasks(),
  });

  const items = tasksQuery.data?.items ?? [];
  const visible = items.filter((item) =>
    tab === 'active'
      ? item.status === 'accepted' || item.status === 'in_progress'
      : item.status === 'completed',
  );

  return (
    <MobileLayout title="My Assigned Tasks" unreadCount={unreadCount}>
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
          Active ({items.filter((i) => i.status !== 'completed').length})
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
          Completed ({items.filter((i) => i.status === 'completed').length})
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
    </MobileLayout>
  );
};
