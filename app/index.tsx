import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { LoadingState } from '@/src/components';
import { useAuth } from '@/src/lib/auth';
import { hasCompletedWelcome } from '@/src/lib/onboarding';

export default function Index() {
  const { loading, session } = useAuth();
  const [welcomeComplete, setWelcomeComplete] = useState<boolean>();
  useEffect(() => {
    void hasCompletedWelcome().then(setWelcomeComplete);
  }, []);
  if (loading || welcomeComplete === undefined) return <LoadingState />;
  return <Redirect href={session || welcomeComplete ? '/search' : '/welcome'} />;
}
