import { supabase } from './supabase';

// Local identity is for routing and query scoping. Supabase still enforces access.
export async function currentSession() {
  try {
    const { data, error } = await supabase.auth.getSession();
    return error ? null : data.session;
  } catch (error) {
    if (__DEV__ && !isMissingSession(error)) {
      console.warn('Could not restore the saved login.');
    }
    return null;
  }
}

export function isMissingSession(error: unknown) {
  if (typeof error === 'string') {
    return /AuthSessionMissingError|auth session missing/i.test(error);
  }
  if (!error || typeof error !== 'object') return false;
  const { name, code, message } = error as {
    name?: string;
    code?: string;
    message?: string;
  };
  return (
    name === 'AuthSessionMissingError' ||
    code === 'session_not_found' ||
    /auth session missing|authentication required|jwt expired/i.test(message ?? '')
  );
}
