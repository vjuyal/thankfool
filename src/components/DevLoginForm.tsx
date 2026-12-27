import { router, useLocalSearchParams } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, TextInput } from 'react-native';

import { AppText, Button, DevAccountSwitcher, Screen } from '@/src/components';
import { signInDestination } from '@/src/lib/onboarding';
import { supabase } from '@/src/lib/supabase';
import { border, colors, radius, sizes, spacing, typography } from '@/src/theme';

function friendlyError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) {
    return 'Email or password is incorrect.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Confirm this email in Supabase before signing in.';
  }
  if (normalized.includes('network') || normalized.includes('fetch')) {
    return 'Could not reach Supabase. Check your connection and try again.';
  }
  return 'Sign-in did not work. Check your details and try again.';
}

export default function DevLoginForm() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const signIn = async (nextEmail = email.trim(), nextPassword = password) => {
    if (!nextEmail || !nextPassword) {
      setError('Enter both your email and password.');
      return;
    }

    setSigningIn(true);
    setError(null);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: nextEmail,
        password: nextPassword,
      });
      if (signInError) {
        setError(friendlyError(signInError.message));
        return;
      }
      if (!data.session) {
        setError('Could not sign in. Please try again.');
        return;
      }
      router.replace(signInDestination(returnTo));
    } catch {
      setError('Could not sign in. Check your connection and try again.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.page}
      >
        <AppText size="title">Dev login</AppText>

        <AppText size="small">Dev only. Not part of the real app.</AppText>
        <DevAccountSwitcher returnTo={returnTo} />

        <AppText size="small">EMAIL</AppText>
        <TextInput
          accessibilityLabel="Email"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="dev@example.com"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={email}
        />
        <AppText size="small">PASSWORD</AppText>
        <TextInput
          accessibilityLabel="Password"
          autoCapitalize="none"
          autoComplete="password"
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={colors.muted}
          secureTextEntry
          style={styles.input}
          value={password}
        />
        {error ? (
          <AppText accessibilityRole="alert" size="small" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <Button
          disabled={signingIn}
          icon={LogIn}
          label={signingIn ? 'Signing in…' : 'Sign in'}
          onPress={() => void signIn()}
          style={styles.button}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: spacing.md, padding: spacing.lg },
  input: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    color: colors.black,
    fontFamily: typography.family,
    fontSize: typography.body,
    height: sizes.input,
    paddingHorizontal: spacing.md,
  },
  error: { backgroundColor: colors.yellow, padding: spacing.xs },
  button: { marginTop: 'auto' },
});
