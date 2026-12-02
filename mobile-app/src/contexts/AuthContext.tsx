import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { MeResponse } from '@shared/types/api';
import { ApiClientError, mobileApi } from '../lib/api';
import { supabase } from '../lib/supabase';

export type MobilePortalRole = 'resident' | 'service_provider';

interface AuthState {
  user: MeResponse | null;
  loading: boolean;
  authError: string | null;
  signInForPortal: (email: string, password: string, expectedRole: MobilePortalRole) => Promise<MeResponse>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const purgeSessionState = useCallback(async () => {
    setUser(null);
    queryClient.clear();
    if (supabase) {
      await supabase.removeAllChannels();
      await supabase.auth.signOut();
    }
  }, [queryClient]);

  const validateMeProfile = (me: MeResponse, expectedRole?: MobilePortalRole): string | null => {
    if (!me.is_active) {
      return 'Your account is deactivated. Contact apartment management.';
    }
    if (me.role === 'admin') {
      return 'Administrator accounts must sign in through the CivicSolu website.';
    }
    if (expectedRole && me.role !== expectedRole) {
      const label = expectedRole === 'resident' ? 'Resident' : 'Service Provider';
      return `Role mismatch: this account is not registered as a ${label}.`;
    }
    if (me.role === 'resident' && me.verification_status !== 'verified') {
      return 'Your resident unit membership is awaiting administrator verification.';
    }
    if (me.role === 'service_provider' && me.approval_status !== 'approved') {
      return 'Your service provider account is awaiting administrator approval.';
    }
    return null;
  };

  const restoreSession = useCallback(async () => {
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
      const me = await mobileApi.getMe();
      const err = validateMeProfile(me);
      if (err) {
        await purgeSessionState();
        setAuthError(err);
        return;
      }
      setUser(me);
    } catch (err) {
      await purgeSessionState();
      if (err instanceof ApiClientError && err.status !== 401) {
        setAuthError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [purgeSessionState]);

  useEffect(() => {
    void restoreSession();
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
  }, [restoreSession, queryClient]);

  const signInForPortal = async (
    email: string,
    password: string,
    expectedRole: MobilePortalRole,
  ): Promise<MeResponse> => {
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    setAuthError(null);
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (signInErr) {
      throw new Error(signInErr.message);
    }

    try {
      const me = await mobileApi.getMe();
      const validationError = validateMeProfile(me, expectedRole);
      if (validationError) {
        await purgeSessionState();
        throw new Error(validationError);
      }
      queryClient.clear();
      setUser(me);
      return me;
    } catch (err) {
      await purgeSessionState();
      throw err instanceof Error ? err : new Error('Failed to verify account profile.');
    }
  };

  const signOut = async () => {
    setAuthError(null);
    await purgeSessionState();
  };

  const refreshProfile = async () => {
    const me = await mobileApi.getMe();
    setUser(me);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        signInForPortal,
        signOut,
        refreshProfile,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
