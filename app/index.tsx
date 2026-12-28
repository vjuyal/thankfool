import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { LoadingState } from '@/src/components';
import { useAuth } from '@/src/lib/auth';
import { takeEmailReturn } from '@/src/lib/email-auth';
import {
  completeWelcome,
  signInDestination,
  hasCompletedWelcome,
} from '@/src/lib/onboarding';

export default function Index() {
  const [callback] = useState(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    const { search, hash } = window.location;
    return /[?&#](code|error|error_code|error_description)=/.test(search + hash);
  });
  const { loading, session } = useAuth();
  const [welcomeComplete, setWelcomeComplete] = useState<boolean>();
  useEffect(() => {
    if (!callback) void hasCompletedWelcome().then(setWelcomeComplete);
  }, [callback]);

  useEffect(() => {
    if (!callback || loading) return;
    const returnTo = signInDestination(takeEmailReturn());
    if (!session) {
      router.replace({ pathname: '/sign-in', params: { returnTo, error: 'email' } });
      return;
    }
    void completeWelcome()
      .catch(() => undefined)
      .then(() => router.replace(returnTo));
  }, [callback, loading, session]);
  if (loading || welcomeComplete === undefined) return <LoadingState />;
  return <Redirect href={session || welcomeComplete ? '/search' : '/welcome'} />;
}
