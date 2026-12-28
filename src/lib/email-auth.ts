import type { SupabaseClient } from '@supabase/supabase-js';

const emailReturnKey = 'thankfool.email-return';

export function takeEmailReturn() {
  const destination = globalThis.localStorage?.getItem(emailReturnKey);
  globalThis.localStorage?.removeItem(emailReturnKey);
  return destination ?? undefined;
}

export async function requestEmailLink(
  auth: SupabaseClient['auth'],
  email: string,
  returnTo: string,
) {
  // Keep the return path out of the exact, allow-listed PKCE callback URL.
  const emailRedirectTo = __DEV__ ? window.location.origin : 'https://www.thankfool.com';
  const result = await auth.signInWithOtp({ email, options: { emailRedirectTo } });
  if (!result.error) localStorage.setItem(emailReturnKey, returnTo);
  return result;
}

export function requestEmailCode(auth: SupabaseClient['auth'], email: string) {
  const emailRedirectTo = 'http://localhost:8081';
  return auth.signInWithOtp({
    email,
    options: { emailRedirectTo, shouldCreateUser: true },
  });
}
