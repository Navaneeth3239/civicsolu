import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@shared/types/api';
import { supabase } from '../lib/supabase';

export function useAdminRealtime(user: MeResponse | null): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`civicsolu-admin-${user.apartment.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'complaints',
          filter: `apartment_id=eq.${user.apartment.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
          void queryClient.invalidateQueries({ queryKey: ['admin', 'complaints'] });
          void queryClient.invalidateQueries({ queryKey: ['admin', 'complaint-detail'] });
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void queryClient.invalidateQueries({ queryKey: ['admin'] });
        }
      });

    return () => {
      if (supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user, queryClient]);
}
