import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check } from 'lucide-react';
import { EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

export const NotificationsPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => mobileApi.getNotifications(),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => mobileApi.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const openComplaint = (complaintId?: string | null) => {
    if (!complaintId || !user) return;
    if (user.role === 'resident') {
      navigate(`/resident/complaints/${complaintId}`);
    } else if (user.role === 'service_provider') {
      navigate(`/provider/tasks/${complaintId}`);
    }
  };

  return (
    <MobileLayout title={t('notificationsTitle')} unreadCount={unreadCount}>
      {query.isLoading ? (
        <SkeletonCard count={3} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState
          title={t('allCaughtUp')}
          description="Updates when requests are accepted, started, or completed will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {query.data.items.map((n) => (
            <article
              key={n.id}
              className={`rounded-[12px] border p-4 shadow-sm flex items-start justify-between gap-3 ${
                n.is_read ? 'bg-white border-slate-200' : 'bg-[#E6F4F4]/60 border-[#087F82]/30'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (!n.is_read) markRead.mutate(n.id);
                  openComplaint(n.complaint_id);
                }}
                className="text-left flex-1 min-w-0 space-y-1"
              >
                <div className="flex items-center gap-2">
                  <Bell className="w-3.5 h-3.5 text-[#087F82] shrink-0" aria-hidden />
                  <span className="text-sm font-semibold text-[#14243A]">{n.title}</span>
                  {!n.is_read && (
                    <span className="w-2 h-2 rounded-full bg-[#087F82]" aria-label="Unread" />
                  )}
                </div>
                <p className="text-xs text-slate-600">{n.message}</p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </button>

              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead.mutate(n.id)}
                  aria-label="Mark notification as read"
                  className="min-w-[40px] min-h-[40px] rounded-[10px] border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-[#087F82]"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </MobileLayout>
  );
};
