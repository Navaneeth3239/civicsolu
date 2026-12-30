import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@shared/types/api';
import { supabase } from '../lib/supabase';

export function useAdminRealtime(user: MeResponse | null): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!supabase || !user) return;

    if (user.role === 'super_admin') {
      const channel = supabase
        .channel(`civicsolu-super-admin-${user.id}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'complaints' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'apartment_managers' }, () => {
          void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
        })
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `recipient_id=eq.${user.id}`,
          },
          () => {
            void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
          },
        )
        .subscribe();

      return () => {
        if (supabase) void supabase.removeChannel(channel);
      };
    }

    const aptId = user.apartment?.id;
    if (!aptId) return;

    const channel = supabase
      .channel(`civicsolu-manager-${aptId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'complaints',
          filter: `apartment_id=eq.${aptId}`,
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
