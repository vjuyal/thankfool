import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { currentSession, isMissingSession } from './session';
import { supabase } from './supabase';

export function useAccountRestriction(userId?: string) {
  const [failedFor, setFailedFor] = useState<string>();
  const [account, setAccount] = useState<{ id: string; restricted: boolean }>();
  useEffect(() => {
    if (!userId) return;
    let active = true;
    let request = 0;
    const refresh = async () => {
      const current = ++request;
      try {
        const session = await currentSession();
        if (!active || session?.user.id !== userId) return;
        const { data, error } = await supabase
          .from('users')
          .select('restricted_at')
          .eq('id', userId)
          .single();
        if (error) throw error;
        if (active && current === request) {
          setFailedFor(undefined);
          const restricted = data.restricted_at != null;
          setAccount((previous) =>
            previous?.id === userId && previous.restricted === restricted
              ? previous
              : { id: userId, restricted },
          );
        }
      } catch (cause) {
        if (!active || isMissingSession(cause)) return;
        if (active && current === request) setFailedFor(userId);
        if (__DEV__) console.warn('[account restriction]', cause);
      }
    };
    void refresh();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') void refresh();
    }, 30_000);
    return () => {
      active = false;
      clearInterval(interval);
      listener.remove();
    };
  }, [userId]);
  const restricted = !!userId && account?.id === userId && account.restricted;
  const postingBlocked = !!userId && (account?.id !== userId || restricted);
  const checkFailed = !!userId && failedFor === userId && account?.id !== userId;
  return { restricted, postingBlocked, checkFailed };
}
