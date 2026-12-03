import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { MeResponse } from '@shared/types/api';

export function useRealtimeSync(user: MeResponse | null): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`civicsolu-mobile-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'complaints',
          filter: `apartment_id=eq.${user.apartment.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['complaints'] });
          void queryClient.invalidateQueries({ queryKey: ['complaint'] });
          void queryClient.invalidateQueries({ queryKey: ['provider'] });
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
          void queryClient.invalidateQueries({ queryKey: ['notifications'] });
          void queryClient.invalidateQueries({ queryKey: ['provider', 'feedback'] });
          void queryClient.invalidateQueries({ queryKey: ['complaint'] });
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'announcements',
          filter: `apartment_id=eq.${user.apartment.id}`,
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['announcements'] });
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void queryClient.invalidateQueries({ queryKey: ['complaints'] });
          void queryClient.invalidateQueries({ queryKey: ['provider'] });
          void queryClient.invalidateQueries({ queryKey: ['notifications'] });
        }
      });

    return () => {
      if (supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user, queryClient]);
}
