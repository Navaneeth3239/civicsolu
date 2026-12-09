import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Megaphone, Pin } from 'lucide-react';
import { EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { useI18n } from '../../contexts/I18nContext';
import { mobileApi } from '../../lib/api';

export const AnnouncementsPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { t } = useI18n();
  const query = useQuery({
    queryKey: ['announcements'],
    queryFn: () => mobileApi.getAnnouncements(),
  });

  return (
    <MobileLayout title={t('announcementsPageTitle')} unreadCount={unreadCount}>
      {query.isLoading ? (
        <SkeletonCard count={3} />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : !query.data?.items.length ? (
        <EmptyState
          title="No announcements"
          description="Noticeboard updates from your apartment management will appear here."
        />
      ) : (
        <div className="space-y-3">
          {query.data.items.map((a) => (
            <article key={a.id} className="g-panel p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B7F26B]">
                  <Megaphone className="w-3.5 h-3.5" aria-hidden />
                  Management Notice
                </span>
                {a.is_pinned && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-[#FFE27A] text-[#2B2200] rounded-full px-2.5 py-0.5">
                    <Pin className="w-3 h-3" aria-hidden /> Pinned
                  </span>
                )}
              </div>
              <h2 className="text-base font-medium text-[#F4FBEA]">{a.title}</h2>
              <p className="text-sm text-[#D5E3C2] leading-relaxed whitespace-pre-line">{a.content}</p>
              <p className="text-[11px] text-[#D5E3C2]/75 tabular-nums">
                Posted by {a.author_name} &middot; {new Date(a.published_at).toLocaleDateString()}
              </p>
            </article>
          ))}
        </div>
      )}
    </MobileLayout>
  );
};
