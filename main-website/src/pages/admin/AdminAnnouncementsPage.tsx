import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Pin } from 'lucide-react';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { AdminLayout } from '../../components/AdminLayout';
import { adminApi } from '../../lib/api';

export const AdminAnnouncementsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['admin', 'announcements'],
    queryFn: () => adminApi.getAnnouncements(),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      adminApi.createAnnouncement({
        title: title.trim(),
        content: content.trim(),
        is_pinned: isPinned,
      }),
    onSuccess: () => {
      setTitle('');
      setContent('');
      setIsPinned(false);
      setFormError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
    onError: (e) => setFormError(e instanceof Error ? e.message : 'Unable to publish announcement.'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || content.trim().length < 5) {
      setFormError('Please provide a valid title and notice content.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <AdminLayout title="Apartment Announcements">
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-[14px] p-6 shadow-sm space-y-4 h-fit">
          <h2 className="text-base font-bold text-[#14243A]">Publish New Notice</h2>
          {formError && <ErrorState message={formError} />}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="ann-title" className="block text-sm font-medium text-[#14243A] mb-1">
                Title
              </label>
              <input
                id="ann-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Scheduled elevator inspection"
                className="w-full min-h-[44px] px-3.5 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label htmlFor="ann-body" className="block text-sm font-medium text-[#14243A] mb-1">
                Notice Details
              </label>
              <textarea
                id="ann-body"
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Share maintenance schedules, water shutoffs, or safety notices."
                className="w-full px-3.5 py-2.5 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#14243A] cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="w-4 h-4 accent-[#087F82]"
              />
              <span>Pin to top of resident noticeboard</span>
            </label>

            <ActionButton type="submit" loading={createMutation.isPending} fullWidth>
              Publish Announcement
            </ActionButton>
          </form>
        </section>

        <section className="lg:col-span-7 space-y-3">
          {query.isLoading ? (
            <SkeletonCard count={3} />
          ) : query.isError ? (
            <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
          ) : !query.data?.items.length ? (
            <EmptyState
              title="No announcements published"
              description="Notices you publish will sync to residents in this apartment."
            />
          ) : (
            query.data.items.map((a) => (
              <article
                key={a.id}
                className="bg-white border border-slate-200 rounded-[14px] p-5 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087F82]">
                    <Megaphone className="w-4 h-4" aria-hidden />
                    {a.author_name}
                  </span>
                  {a.is_pinned && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-[8px] px-2 py-0.5">
                      <Pin className="w-3 h-3" aria-hidden /> Pinned
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-[#14243A]">{a.title}</h3>
                <p className="text-sm text-slate-700 whitespace-pre-line">{a.content}</p>
                <p className="text-xs text-slate-400 tabular-nums">
                  {new Date(a.published_at).toLocaleString()}
                </p>
              </article>
            ))
          )}
        </section>
      </div>
    </AdminLayout>
  );
};
