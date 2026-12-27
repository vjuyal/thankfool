import { Session } from '@supabase/supabase-js';
import {
  PropsWithChildren,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { removeVerifiedSelfie } from './onboarding';
import { useAccountRestriction } from './restrictions';
import { currentSession, isMissingSession } from './session';
import { supabase } from './supabase';

type AuthValue = {
  session: Session | null;
  loading: boolean;
  restricted: boolean;
  checkFailed: boolean;
  postingBlocked: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    let receivedEvent = false;
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      receivedEvent = true;
      setSession(nextSession);
      setLoading(false);
    });

    // A late storage read must not restore a session after a sign-out event.
    const restore = (stored: Session | null) => {
      if (!mounted || receivedEvent) return;
      setSession(stored);
      setLoading(false);
    };
    void currentSession().then(restore);

    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    if (userId) void removeVerifiedSelfie(userId).catch(() => undefined);
  }, [userId]);

  const { restricted, postingBlocked, checkFailed } = useAccountRestriction(userId);
  const value = useMemo<AuthValue>(
    () => ({
      session,
      loading,
      restricted,
      checkFailed,
      postingBlocked,
      signOut: async () => {
        if (!(await currentSession())) return;
        const { error } = await supabase.auth.signOut();
        if (error && !isMissingSession(error)) throw error;
      },
    }),
    [loading, session, restricted, postingBlocked, checkFailed],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
