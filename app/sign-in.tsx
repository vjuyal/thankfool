import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/src/components';
import { EmailSignIn } from '@/src/components/EmailSignIn';
import { useAuth } from '@/src/lib/auth';
import { devToolsEnabled } from '@/src/lib/dev-tools';
import { completeWelcome, signInDestination } from '@/src/lib/onboarding';
import { supabase } from '@/src/lib/supabase';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" accessibilityElementsHidden>
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84A11 11 0 0 0 12 23Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.1a6.61 6.61 0 0 1 0-4.2V7.06H2.16a11.02 11.02 0 0 0 0 9.88Z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.57 10.57 0 0 0 12 1a11 11 0 0 0-9.84 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"
      />
    </Svg>
  );
}

export default function SignInSheet() {
  const params = useLocalSearchParams<{
    returnTo?: string;
    code?: string;
    error?: string;
  }>();
  const returnTo = signInDestination(params.returnTo);
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [showEmail, setShowEmail] = useState(false);
  const finishing = useRef(false);
  const linked = useRef(false);

  useEffect(() => {
    if (loading || !session || finishing.current) return;
    finishing.current = true;
    void completeWelcome()
      .catch(() => undefined)
      .then(() => router.replace(returnTo));
  }, [loading, returnTo, session]);

  useEffect(() => {
    // On web Supabase initializes the PKCE session before reporting auth state.
    if (Platform.OS === 'web' || !params.code || loading || session || linked.current)
      return;
    linked.current = true;
    void supabase.auth
      .exchangeCodeForSession(params.code)
      .then(({ error }) => {
        if (error) setError('Google sign-in could not finish. Please try again.');
      })
      .catch(() => setError('Could not reach Google. Please try again.'));
  }, [loading, params.code, session]);

  const callbackError =
    !busy &&
    !loading &&
    !session &&
    (params.error || (Platform.OS === 'web' && params.code))
      ? 'Google sign-in could not finish. Please try again.'
      : undefined;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/search');
  };

  const google = async () => {
    setBusy(true);
    setError(undefined);
    try {
      const web = Platform.OS === 'web';
      const redirectTo = web
        ? window.location.href
        : Linking.createURL('sign-in', { queryParams: { returnTo } });
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: !web },
      });
      if (error || !data.url) throw error;
      if (!web) await Linking.openURL(data.url);
    } catch {
      setError('Could not start Google sign-in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.scrim}
    >
      <Pressable
        accessibilityLabel="Dismiss sign in"
        style={StyleSheet.absoluteFill}
        onPress={close}
      />
      <View accessibilityViewIsModal style={styles.sheet}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.body,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
        >
          <View style={styles.handle} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close sign in"
            style={styles.close}
            onPress={close}
          >
            <X size={sizes.iconMd} color={colors.black} />
          </Pressable>
          {Platform.OS !== 'web' && showEmail ? (
            <EmailSignIn onClose={() => setShowEmail(false)} />
          ) : (
            <>
              <AppText size="title" accessibilityRole="header" style={styles.title}>
                Sign in
              </AppText>
              <AppText tone="muted" style={styles.description}>
                Sign in to pick up where you left off.
              </AppText>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
                disabled={busy || loading}
                onPress={() => void google()}
                style={({ pressed }) => [styles.google, pressed && styles.pressed]}
              >
                <GoogleMark />
                <AppText size="label">Continue with Google</AppText>
              </Pressable>
              {Platform.OS !== 'web' && (
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={() => {
                    setError(undefined);
                    setShowEmail(true);
                  }}
                  style={styles.link}
                >
                  <AppText size="label">Use email instead</AppText>
                </Pressable>
              )}
              {__DEV__ && devToolsEnabled && (
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/dev-login', params: { returnTo } })
                  }
                  style={styles.link}
                >
                  <AppText size="small">Dev sign in</AppText>
                </Pressable>
              )}
            </>
          )}
          {error || callbackError ? (
            <AppText accessibilityRole="alert" style={styles.error}>
              {error ?? callbackError}
            </AppText>
          ) : null}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(43,33,24,0.35)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    borderTopColor: colors.black,
    maxHeight: '94%',
    overflow: 'hidden',
  },
  body: { paddingHorizontal: 20, paddingTop: spacing.md, gap: spacing.md },
  handle: {
    height: 4,
    width: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.outlineVariant,
    alignSelf: 'center',
  },
  close: {
    position: 'absolute',
    right: 12,
    top: 10,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { textAlign: 'center', paddingHorizontal: 32, marginTop: spacing.xs },
  description: { textAlign: 'center', marginBottom: spacing.xs },
  google: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    minHeight: sizes.button,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pressed: { opacity: 0.75 },
  link: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  error: { color: colors.error, textAlign: 'center' },
});
