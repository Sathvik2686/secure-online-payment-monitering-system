import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  createDemoAccount,
  getActiveDemoProfile,
  signInDemoAccount,
  signOutDemoAccount,
  subscribeToDemoDatabase,
} from './demoDb';
import type { Profile, UserRole } from './types';
import { supabase } from './supabase';
import { getErrorMessage } from './errors';

interface AuthContextValue {
  user: Profile | null;
  role: UserRole | null;
  isAdmin: boolean;
  loading: boolean;
  startupError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, role: UserRole) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [startupError, setStartupError] = useState<string | null>(null);

  useEffect(() => {
    if (supabase) {
      const client = supabase;
      let active = true;
      const loadProfile = async (userId: string | null) => {
        if (!userId) {
          if (active) setUser(null);
          return;
        }
        const { data, error } = await client
          .from('profiles')
          .select('id,email,role,created_at')
          .eq('id', userId)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('Your account profile is missing. Contact the project administrator.');
        if (active) setUser(data as Profile);
      };

      void client.auth.getSession().then(async ({ data, error }) => {
        if (error) throw error;
        await loadProfile(data.session?.user.id ?? null);
      }).catch((error: unknown) => {
        if (active) setStartupError(getErrorMessage(error, 'Could not load your account.'));
      }).finally(() => {
        if (active) setLoading(false);
      });
      const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
        void loadProfile(session?.user.id ?? null).catch((error: unknown) => {
          if (active) setStartupError(getErrorMessage(error, 'Could not load your account.'));
        });
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    let active = true;
    const refreshUser = async () => {
      try {
        const profile = await getActiveDemoProfile();
        if (active) {
          setUser(profile);
          setStartupError(null);
        }
      } catch (error) {
        if (active) {
          setStartupError(error instanceof Error ? error.message : 'Could not open project db.json.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void refreshUser();
    const unsubscribe = subscribeToDemoDatabase(() => { void refreshUser(); });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      isAdmin: user?.role === 'admin',
      loading,
      startupError,
      async signIn(email, password) {
        try {
          if (supabase) {
            const { data, error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;
            if (!data.user) throw new Error('Sign-in did not return an account.');
            const { data: profile, error: profileError } = await supabase
              .from('profiles')
              .select('id,email,role,created_at')
              .eq('id', data.user.id)
              .single();
            if (profileError) throw profileError;
            setUser(profile as Profile);
            return { error: null };
          }
          setUser(await signInDemoAccount(email, password));
          setStartupError(null);
          return { error: null };
        } catch (error) {
          return { error: getErrorMessage(error, 'Sign-in failed. Please try again.') };
        }
      },
      async signUp(email, password, role) {
        try {
          if (supabase) {
            void role;
            const { data, error } = await supabase.auth.signUp({ email, password });
            if (error) throw error;
            if (data.user && data.session) {
              const { data: profile, error: profileError } = await supabase
                .from('profiles')
                .select('id,email,role,created_at')
                .eq('id', data.user.id)
                .single();
              if (profileError) throw profileError;
              setUser(profile as Profile);
            }
            return { error: null };
          }
          setUser(await createDemoAccount(email, password, role));
          setStartupError(null);
          return { error: null };
        } catch (error) {
          return { error: getErrorMessage(error, 'Account creation failed. Please try again.') };
        }
      },
      async resetPassword(email) {
        try {
          if (supabase) {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
              redirectTo: window.location.origin,
            });
            if (error) throw error;
            return { error: null };
          }
          return { error: 'Email-based password recovery requires the configured Supabase backend.' };
        } catch (error) {
          return { error: getErrorMessage(error, 'Password reset request failed. Please try again.') };
        }
      },
      async updatePassword(password) {
        if (!supabase) return { error: 'Password recovery requires the configured Supabase backend.' };
        try {
          const { error } = await supabase.auth.updateUser({ password });
          return { error: error?.message ?? null };
        } catch (error) {
          return { error: getErrorMessage(error, 'Password update failed. Please try again.') };
        }
      },
      async signOut() {
        if (supabase) {
          const { error } = await supabase.auth.signOut();
          if (error) throw error;
          setUser(null);
          return;
        }
        await signOutDemoAccount();
        setUser(null);
      },
    }),
    [user, loading, startupError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
