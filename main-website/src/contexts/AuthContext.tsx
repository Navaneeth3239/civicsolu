import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@shared/types/api';
import { adminApi, ApiClientError } from '../lib/api';
import { supabase } from '../lib/supabase';

interface AdminAuthState {
  user: MeResponse | null;
  loading: boolean;
  signInAdmin: (email: string, password: string) => Promise<MeResponse>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AdminAuthState | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const purgeSession = useCallback(async () => {
    setUser(null);
    queryClient.clear();
    if (supabase) {
      await supabase.removeAllChannels();
      await supabase.auth.signOut();
    }
  }, [queryClient]);

  const restore = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setUser(null);
        return;
      }
      const me = await adminApi.getMe();
      if (me.role !== 'admin' || !me.is_active) {
        await purgeSession();
        return;
      }
      setUser(me);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await purgeSession();
      } else {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, [purgeSession]);

  useEffect(() => {
    void restore();
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        queryClient.clear();
      }
    });
    return () => subscription.unsubscribe();
  }, [restore, queryClient]);

  const signInAdmin = async (email: string, password: string): Promise<MeResponse> => {
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);

    try {
      const me = await adminApi.getMe();
      if (!me.is_active) {
        await purgeSession();
        throw new Error('Your administrator account is inactive.');
      }
      if (me.role !== 'admin') {
        await purgeSession();
        throw new Error(
          'Access denied: Resident and Service Provider accounts must sign in via the CivicSolu mobile app.',
        );
      }
      queryClient.clear();
      setUser(me);
      return me;
    } catch (err) {
      await purgeSession();
      throw err instanceof Error ? err : new Error('Administrator verification failed.');
    }
  };

  const signOut = async () => {
    await purgeSession();
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInAdmin, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAdminAuth(): AdminAuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AuthProvider');
  return ctx;
}
