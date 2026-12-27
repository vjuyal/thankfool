import { Redirect, useIsFocused, usePathname, useLocalSearchParams } from 'expo-router';
import { Fragment, PropsWithChildren } from 'react';

import { LoadingState } from './States';

import { useAuth } from '@/src/lib/auth';
import { signInRoute } from '@/src/lib/onboarding';

// Keep private queries, focus effects and subscriptions outside the guest tree.
export function SessionRequired({ children }: PropsWithChildren) {
  const { loading, session } = useAuth();
  const focused = useIsFocused();
  const path = usePathname();
  const params = useLocalSearchParams();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && key !== 'id' && key !== 'code')
      query.set(key, value);
  }
  if (loading) return <LoadingState />;
  if (!session)
    return focused ? (
      <Redirect href={signInRoute(query.toString() ? path + '?' + query : path)} />
    ) : null;
  return <Fragment key={session.user.id}>{children}</Fragment>;
}
