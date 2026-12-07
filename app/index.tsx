import { Redirect } from 'expo-router';

import { LoadingState } from '@/src/components';
import { useAuth } from '@/src/lib/auth';

export default function Index() {
  const { loading, session } = useAuth();
  if (loading) return <LoadingState />;
  return <Redirect href={session ? '/search' : '/welcome'} />;
}
