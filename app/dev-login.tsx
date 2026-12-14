import { Redirect, router } from 'expo-router';
import { LogIn } from 'lucide-react-native';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AppText, Button, Screen } from '@/src/components';
import { supabase } from '@/src/lib/supabase';
import { border, colors, radius, sizes, spacing, typography } from '@/src/theme';

const testAccounts = [
  { email: 'test1@thankfool.test', firstName: 'Aakash', label: 'Test 1' },
  { email: 'test2@thankfool.test', firstName: 'Maya', label: 'Test 2' },
  { email: 'test3@thankfool.test', firstName: 'Ravi', label: 'Test 3' },
] as const;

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

export default function DevLoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  if (!__DEV__ || process.env.EXPO_PUBLIC_DEV_LOGIN !== 'true') {
    return <Redirect href="/welcome" />;
  }

  const signIn = async (nextEmail = email.trim(), nextPassword = password) => {
    if (!nextEmail || !nextPassword) {
      setError('Enter both your email and password.');
      return;
    }

    setSigningIn(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: nextEmail,
      password: nextPassword,
    });
    setSigningIn(false);

    if (signInError) {
      setError(friendlyError(signInError.message));
      return;
    }

    router.replace('/search');
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.page}
      >
        <AppText size="title">Dev login</AppText>
        <AppText size="small">Dev only. Not part of the real app.</AppText>
        <View style={styles.switcher}>
          {testAccounts.map((account) => (
            <Pressable
              disabled={signingIn}
              key={account.email}
              onPress={() =>
                void signIn(
                  account.email,
                  process.env.EXPO_PUBLIC_DEV_TEST_PASSWORD ?? '',
                )
              }
              style={styles.account}
            >
              <AppText size="small">{account.label}</AppText>
              <AppText size="tiny" tone="muted">
                {account.firstName}
              </AppText>
            </Pressable>
          ))}
        </View>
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
  switcher: { flexDirection: 'row', gap: spacing.xs },
  account: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    flex: 1,
    gap: spacing.xxs,
    padding: spacing.sm,
  },
  button: { marginTop: 'auto' },
});
