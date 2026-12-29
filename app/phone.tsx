import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, ChevronDown, Gift, Lock } from 'lucide-react-native';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AppText, Button, Chip, LoadingState, Screen } from '@/src/components';
import { useAuth } from '@/src/lib/auth';
import { signInDestination, signInRoute } from '@/src/lib/onboarding';
import { supabase } from '@/src/lib/supabase';
import { border, colors, layout, radius, sizes, spacing, typography } from '@/src/theme';

// The save call raises reasons a person can act on. Showing "check your
// connection" for all of them hides the one that says what to fix.
const SAVE_ERROR_MESSAGES: Record<string, string> = {
  'Enter a valid phone number.': 'That number looks incomplete. Check it and try again.',
  'Accept the terms before adding your number.':
    'Accept the terms first, then come back to add your number.',
  'Sign in required.': 'Sign in again to add your number.',
};

function saveErrorMessage(error: unknown) {
  const message =
    typeof error === 'object' && error && 'message' in error
      ? String((error as { message?: unknown }).message ?? '')
      : '';
  const known = SAVE_ERROR_MESSAGES[message];
  if (known) return known;
  // PGRST202 is PostgREST saying the function does not exist, which is a setup
  // problem rather than anything the person can fix.
  const code =
    typeof error === 'object' && error && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  if (code === 'PGRST202') return 'This step is not set up yet. Nothing you did caused it.';
  return 'Could not save your number. Check your connection and try again.';
}

function normalizePhone(raw: string, countryCode: '+1' | '+91') {
  const digits = raw.replace(/\D/g, '');
  const prefix = countryCode.slice(1);
  const local =
    digits.length > 10 && digits.startsWith(prefix)
      ? digits.slice(prefix.length)
      : digits;
  if (!/^[\d ().+\-]+$/.test(raw) || local.length < 7 || local.length > 13) return;
  return countryCode + local;
}

export default function PhoneScreen() {
  const { consent, returnTo = '/search' } = useLocalSearchParams<{
    consent?: string;
    returnTo?: string;
  }>();
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState<'+1' | '+91'>('+1');
  const { session, loading } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const destination = signInDestination(returnTo);
  if (loading) return <LoadingState />;
  if (!session)
    return (
      <Redirect
        href={signInRoute('/onboarding/gate?returnTo=' + encodeURIComponent(destination))}
      />
    );
  if (consent !== '1')
    return (
      <Redirect
        href={{ pathname: '/onboarding/gate', params: { returnTo: destination } }}
      />
    );

  const savePhone = async () => {
    const number = normalizePhone(phone.trim(), countryCode);
    if (!number) {
      setError('Enter a complete phone number.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error } = await supabase.rpc('save_recovery_phone', {
        number_input: number,
      });
      if (error) throw error;
      setPhone('');
      router.replace({
        pathname: '/onboarding/selfie',
        params: { returnTo: destination },
      });
    } catch (nextError) {
      setError(saveErrorMessage(nextError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.page}
      >
        <View style={styles.top}>
          <View accessibilityLabel="Step 2 of 4" style={styles.progress}>
            <View style={styles.progressActive} />
            <View style={styles.progressActive} />
            {[2, 3].map((item) => (
              <View key={item} style={styles.progressRest} />
            ))}
          </View>
          <View style={styles.heading}>
            <Chip compact icon={Gift} label="Nearby. Priceless." selected />
            <AppText size="authTitle" style={styles.title}>
              Be Thankfool.{`\n`}
              <AppText size="authTitle" style={styles.highlight}>
                {"It's priceless."}
              </AppText>
            </AppText>
          </View>
          <View style={styles.form}>
            <AppText size="tiny" style={styles.label}>
              YOUR PHONE NUMBER
            </AppText>
            <View style={styles.phoneRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  'Country code ' +
                  countryCode +
                  ', switch to ' +
                  (countryCode === '+1' ? '+91' : '+1')
                }
                disabled={saving}
                onPress={() =>
                  setCountryCode((value) => (value === '+91' ? '+1' : '+91'))
                }
                style={styles.prefix}
              >
                <AppText size="input">{countryCode}</AppText>
                <ChevronDown
                  color={colors.black}
                  size={sizes.iconSm}
                  strokeWidth={border.width}
                />
              </Pressable>
              <TextInput
                accessibilityLabel="Phone number"
                editable={!saving}
                autoComplete="tel-national"
                keyboardType="phone-pad"
                onChangeText={setPhone}
                placeholder={countryCode === '+91' ? '98765 43210' : '408 555 0142'}
                placeholderTextColor={colors.black}
                style={styles.input}
                value={phone}
              />
            </View>
            <AppText>For account recovery only. We won’t send a text.</AppText>
          </View>
        </View>
        <View style={styles.bottom}>
          {error ? (
            <AppText accessibilityRole="alert" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <Pressable style={styles.privateCard}>
            <Lock color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
            <AppText style={styles.privateCopy}>
              Your number stays private and will be saved as unverified.
            </AppText>
          </Pressable>
          <Button
            disabled={saving || !phone.trim()} disabledReason={!phone.trim() ? "Enter a phone number." : undefined}
            icon={ArrowRight}
            label={saving ? 'Saving…' : 'Continue to selfie'}
            onPress={() => void savePhone()}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: spacing.xl,
    paddingTop: spacing.lg,
  },
  top: { gap: spacing.lg },
  progress: { flexDirection: 'row', gap: spacing.xs },
  progressActive: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    flex: 1,
    height: 6,
  },
  progressRest: {
    backgroundColor: colors.outlineVariant,
    borderRadius: radius.pill,
    flex: 1,
    height: 6,
  },
  heading: { alignItems: 'flex-start', gap: spacing.xs },
  title: { marginTop: spacing.xxs },
  highlight: {
    alignSelf: 'flex-start',
    backgroundColor: colors.yellow,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  form: { gap: spacing.sm, paddingTop: spacing.xs },
  label: { letterSpacing: 1.1 },
  phoneRow: { flexDirection: 'row', gap: spacing.sm, width: layout.full },
  prefix: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    height: sizes.input,
    justifyContent: 'center',
    width: 96,
  },
  input: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.black,
    flex: 1,
    fontFamily: typography.monoFamily,
    fontSize: typography.input,
    height: sizes.input,
    paddingHorizontal: spacing.md,
  },
  bottom: { gap: spacing.sm },
  error: {
    backgroundColor: colors.errorContainer,
    borderColor: colors.black,
    borderRadius: radius.sm,
    borderWidth: border.width,
    padding: spacing.xs,
  },
  privateCard: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    width: layout.full,
  },
  privateCopy: { flex: 1 },
});
