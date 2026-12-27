import type { SupabaseClient } from '@supabase/supabase-js';

// Use the same explicit site for the first signup and a returning email user.
export function requestEmailCode(auth: SupabaseClient['auth'], email: string) {
  const emailRedirectTo = 'http://localhost:8081';
  return auth.signInWithOtp({
    email,
    options: { emailRedirectTo, shouldCreateUser: true },
  });
}
