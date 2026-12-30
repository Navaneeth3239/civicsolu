import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@shared/types/api';
import { ApiClientError, managerApi } from '../lib/api';
import { supabase } from '../lib/supabase';

interface WebAuthState {
  user: MeResponse | null;
  loading: boolean;
  signInManager: (email: string, password: string) => Promise<MeResponse>;
  signInSuperAdmin: (email: string, password: string) => Promise<MeResponse>;
  signInAdmin: (email: string, password: string) => Promise<MeResponse>;
  refreshProfile: () => Promise<MeResponse | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<WebAuthState | null>(null);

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

  const restore = useCallback(async (): Promise<MeResponse | null> => {
    if (!supabase) {
      setLoading(false);
      return null;
    }
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        setUser(null);
        return null;
      }
      const me = await managerApi.getMe();
      if ((me.role !== 'apartment_manager' && me.role !== 'super_admin') || !me.is_active) {
        await purgeSession();
        return null;
      }
      setUser(me);
      return me;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await purgeSession();
      } else {
        setUser(null);
      }
      return null;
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

  const signInWithExpectedRole = async (
    expectedRole: 'apartment_manager' | 'super_admin',
    email: string,
    password: string,
  ): Promise<MeResponse> => {
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);

    try {
      const me = await managerApi.getMe();
      if (!me.is_active) {
        await purgeSession();
        throw new Error('Your account has been deactivated.');
      }
      if (me.role !== expectedRole) {
        await purgeSession();
        if (me.role === 'super_admin') {
          throw new Error('Super Admin accounts must sign in at /super-admin/login.');
        }
        if (me.role === 'apartment_manager') {
          throw new Error('Apartment Manager accounts must sign in at /manager/login.');
        }
        throw new Error(
          `This account has role "${me.role}". Use the CivicSolu mobile app instead.`,
        );
      }
      setUser(me);
      return me;
    } catch (err) {
      if (err instanceof ApiClientError) {
        await purgeSession();
      }
      throw err;
    }
  };

  const signInManager = (email: string, password: string) =>
    signInWithExpectedRole('apartment_manager', email, password);

  const signInSuperAdmin = (email: string, password: string) =>
    signInWithExpectedRole('super_admin', email, password);

  const signOut = async () => {
    await purgeSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signInManager,
        signInSuperAdmin,
        signInAdmin: signInManager,
        refreshProfile: restore,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAdminAuth(): WebAuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AuthProvider');
  return ctx;
}
