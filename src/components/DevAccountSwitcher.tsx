import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { devToolsEnabled } from '@/src/lib/dev-tools';
import { signInDestination } from '@/src/lib/onboarding';
import { currentSession } from '@/src/lib/session';
import { supabase } from '@/src/lib/supabase';
import { border, colors, radius, spacing } from '@/src/theme';

const devTestAccounts = __DEV__
  ? ([
      { email: 'test1@thankfool.test', firstName: 'Aakash' },
      { email: 'test2@thankfool.test', firstName: 'Maya' },
      { email: 'test3@thankfool.test', firstName: 'Ravi' },
    ] as const)
  : [];

export function DevAccountSwitcher({ returnTo = '/search' }: { returnTo?: string }) {
  const [switchingTo, setSwitchingTo] = useState<string>();
  const [error, setError] = useState<string>();

  if (!__DEV__ || !devToolsEnabled) return null;

  const switchAccount = async (email: string) => {
    const password = __DEV__ ? process.env.EXPO_PUBLIC_DEV_TEST_PASSWORD : undefined;
    if (!password) {
      setError('Set EXPO_PUBLIC_DEV_TEST_PASSWORD in the local .env file.');
      return;
    }

    setSwitchingTo(email);
    setError(undefined);
    try {
      if (await currentSession()) {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      router.replace(signInDestination(returnTo));
    } catch {
      setError('Could not switch accounts. Check the test login and try again.');
    } finally {
      setSwitchingTo(undefined);
    }
  };

  return (
    <View style={styles.panel}>
      <AppText size="small">DEV ACCOUNT</AppText>
      <View style={styles.accounts}>
        {devTestAccounts.map((account) => (
          <Pressable
            accessibilityLabel={`Switch to ${account.firstName}`}
            accessibilityRole="button"
            disabled={Boolean(switchingTo)}
            key={account.email}
            onPress={() => void switchAccount(account.email)}
            style={({ pressed }) => [styles.account, pressed && styles.pressed]}
          >
            <AppText size="small">
              {switchingTo === account.email
                ? `Signing in as ${account.firstName}…`
                : account.firstName}
            </AppText>
            <AppText size="tiny" tone="muted">
              {account.email}
            </AppText>
          </Pressable>
        ))}
      </View>
      {error ? (
        <AppText accessibilityRole="alert" size="tiny" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignSelf: 'stretch',
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    gap: spacing.xs,
    marginTop: spacing.lg,
    padding: spacing.sm,
  },
  accounts: { gap: spacing.xs },
  account: {
    backgroundColor: colors.softYellow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  error: { color: colors.error },
  pressed: { opacity: 0.65 },
});
