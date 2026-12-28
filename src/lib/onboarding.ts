import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Alert, Platform } from 'react-native';

import { currentSession, isMissingSession } from './session';
import { supabase } from './supabase';

const welcomeCompleteKey = 'thankfool.welcome-complete';
export const SELFIE_BUCKET = 'verification-selfies';

export type VerificationAccess = 'guest' | 'needs-selfie' | 'pending' | 'verified';

export async function hasCompletedWelcome() {
  if (Platform.OS === 'web') {
    return globalThis.localStorage?.getItem(welcomeCompleteKey) === 'true';
  }
  return (await SecureStore.getItemAsync(welcomeCompleteKey)) === 'true';
}

export async function completeWelcome() {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(welcomeCompleteKey, 'true');
    return;
  }
  await SecureStore.setItemAsync(welcomeCompleteKey, 'true');
}

export async function getVerificationAccess(): Promise<VerificationAccess> {
  const session = await currentSession();
  if (!session) return 'guest';

  const { data, error } = await supabase
    .from('users')
    .select('verified, verification_status, selfie_path')
    .eq('id', session.user.id)
    .single();
  if (error && isMissingSession(error)) return 'guest';
  if (error) throw error;
  if (data.verified) {
    if (data.selfie_path) await removeVerifiedSelfie(session.user.id);
    return 'verified';
  }
  return data.verification_status === 'pending' ? 'pending' : 'needs-selfie';
}

// Only resume known in-app screens. Never pass an external URL to the router.
export function signInDestination(value?: string) {
  if (!value || typeof value !== 'string') return '/search';
  const path = value.split('?')[0];
  if (
    !/^\/(?:profile|search|post|chat|admin|block|report|phone|settings(?:\/(?:edit-profile|blocked|safety|legal))?|onboarding\/(?:gate|pending|selfie)|(?:detail|chat|neighbour|water)\/[\w-]+)$/.test(
      path,
    )
  )
    return '/search';
  return value as Href & string;
}

export async function finishSignIn(returnTo: string) {
  const session = await currentSession();
  if (!session) return;
  await completeWelcome().catch(() => undefined);
  const { data, error } = await supabase
    .from('users')
    .select('first_name')
    .eq('id', session.user.id)
    .maybeSingle();
  if (
    !error &&
    data &&
    !data.first_name?.trim() &&
    !returnTo.startsWith('/settings/edit-profile')
  ) {
    router.replace({ pathname: '/settings/edit-profile', params: { returnTo } });
    return;
  }
  router.replace(signInDestination(returnTo));
}

export function signInRoute(returnTo: string) {
  return {
    pathname: '/sign-in' as const,
    params: { returnTo: signInDestination(returnTo) },
  };
}

export async function requireVerification(returnTo: string): Promise<boolean> {
  let access: VerificationAccess;
  try {
    access = await getVerificationAccess();
  } catch (cause) {
    if (!isMissingSession(cause)) {
      Alert.alert('Could not check your profile', 'Check your connection and try again.');
      return false;
    }
    access = 'guest';
  }
  if (access === 'guest') {
    router.push(signInRoute(`/onboarding/gate?returnTo=${encodeURIComponent(returnTo)}`));
    return false;
  }
  if (access === 'verified') return true;
  router.push({
    pathname: access === 'pending' ? '/onboarding/pending' : '/onboarding/gate',
    params: { returnTo },
  });
  return false;
}

export async function removeVerifiedSelfie(userId: string) {
  if ((await currentSession())?.user.id !== userId) return;
  const { data, error } = await supabase
    .from('users')
    .select('verified, selfie_path')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data?.verified || !data.selfie_path) return;

  const { error: removeError } = await supabase.storage
    .from(SELFIE_BUCKET)
    .remove([data.selfie_path]);
  if (removeError) return;
  await supabase.rpc('clear_verified_selfie');
}
