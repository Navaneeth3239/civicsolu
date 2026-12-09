import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, RefreshCw } from 'lucide-react';
import { ActionButton, EmptyState, ErrorState, SkeletonCard } from '@shared/components/StateViews';
import { MobileLayout } from '../../components/MobileLayout';
import { ComplaintCard } from '../../components/ComplaintCard';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { ApiClientError, mobileApi } from '../../lib/api';

export const ProviderRequestsPage: React.FC<{ unreadCount: number }> = ({ unreadCount }) => {
  const { user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);

  const availableQuery = useQuery({
    queryKey: ['provider', 'available', selectedCategory],
    queryFn: () => mobileApi.getProviderAvailable(selectedCategory || undefined),
  });

  const acceptMutation = useMutation({
    mutationFn: (complaintId: string) => mobileApi.acceptComplaint(complaintId),
    onMutate: (complaintId) => {
      setConflictNotice(null);
      setAcceptingId(complaintId);
    },
    onSuccess: async (detail) => {
      await queryClient.invalidateQueries({ queryKey: ['provider'] });
      navigate(`/provider/tasks/${detail.id}`);
    },
    onError: async (err) => {
      if (err instanceof ApiClientError && err.status === 409) {
        setConflictNotice(
          'This request was just accepted by another eligible provider. Your queue has been refreshed.',
        );
      } else {
        setConflictNotice(err instanceof Error ? err.message : 'Could not accept request.');
      }
      await queryClient.invalidateQueries({ queryKey: ['provider', 'available'] });
    },
    onSettled: () => {
      setAcceptingId(null);
    },
  });

  return (
    <MobileLayout title={t('availableRequestsTitle')} unreadCount={unreadCount}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`min-h-[38px] px-3 rounded-[10px] text-xs font-semibold border whitespace-nowrap ${
              selectedCategory === ''
                ? 'bg-[#14243A] text-white border-[#14243A]'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {t('allEligible')}
          </button>
          {user?.eligible_categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`min-h-[38px] px-3 rounded-[10px] text-xs font-semibold border whitespace-nowrap ${
                selectedCategory === cat.id
                  ? 'bg-[#14243A] text-white border-[#14243A]'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => availableQuery.refetch()}
          aria-label="Refresh available requests"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] bg-white border border-slate-200 text-slate-600 hover:text-[#14243A] shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 ${availableQuery.isFetching ? 'animate-spin' : ''}`}
            aria-hidden
          />
        </button>
      </div>

      {conflictNotice && (
        <div
          role="alert"
          className="bg-amber-50 border border-amber-200 rounded-[12px] p-3.5 flex items-start gap-2.5 text-sm text-amber-900"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden />
          <span>{conflictNotice}</span>
        </div>
      )}

      {availableQuery.isLoading ? (
        <SkeletonCard count={3} />
      ) : availableQuery.isError ? (
        <ErrorState
          message={availableQuery.error.message}
          onRetry={() => availableQuery.refetch()}
        />
      ) : !availableQuery.data?.items.length ? (
        <EmptyState
          title="No pending requests"
          description="Eligible maintenance requests in your apartment will appear here automatically."
        />
      ) : (
        <div className="space-y-3">
          {availableQuery.data.items.map((item) => (
            <ComplaintCard
              key={item.id}
              complaint={item}
              footerAction={
                <div className="flex items-center justify-between gap-3 pt-2">
                  <p className="text-xs text-slate-500 line-clamp-1">{item.description}</p>
                  <ActionButton
                    onClick={() => acceptMutation.mutate(item.id)}
                    loading={acceptingId === item.id}
                    disabled={acceptMutation.isPending}
                    className="shrink-0"
                  >
                    <Check className="w-4 h-4" aria-hidden />
                    {t('acceptBtn')}
                  </ActionButton>
                </div>
              }
            />
          ))}
        </div>
      )}
    </MobileLayout>
  );
};
