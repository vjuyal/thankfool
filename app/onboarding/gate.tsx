import { router, useLocalSearchParams } from 'expo-router';
import { Check, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, PageHeader, Screen } from '@/src/components';
import { useAuth } from '@/src/lib/auth';
import { signInRoute } from '@/src/lib/onboarding';
import { supabase } from '@/src/lib/supabase';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export default function VerificationGateScreen() {
  const { session, loading } = useAuth();
  const { returnTo = '/search' } = useLocalSearchParams<{ returnTo?: string }>();
  const [adult, setAdult] = useState(false);
  const [terms, setTerms] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const continueToVerification = async () => {
    if (loading) return;
    if (!adult || !terms) {
      setError('Confirm that you are 18+ and accept the Terms and Privacy Policy.');
      return;
    }
    setSaving(true);
    setError(undefined);
    if (!session) {
      router.push(signInRoute(`/onboarding/gate?returnTo=${encodeURIComponent(returnTo)}`));
      setSaving(false);
      return;
    }
    try {
      const { error } = await supabase.rpc('accept_onboarding_terms');
      if (error) throw error;
      router.replace({ pathname: '/phone', params: { consent: '1', returnTo } });
    } catch {
      setError('Could not save your consent. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Before you connect" />
      <View style={styles.page}>
        <View style={styles.icon}>
          <ShieldCheck color={colors.black} size={36} strokeWidth={border.width} />
        </View>
        <View style={styles.copy}>
          <AppText size="title">Real people feel safer.</AppText>
          <AppText tone="muted">
            We check that people are real so neighbours feel safe. Your selfie is deleted
            once it is verified. Your recovery number is private and unverified.
          </AppText>
        </View>
        <ConsentRow
          checked={adult}
          label="I am 18 or older"
          onPress={() => setAdult(!adult)}
        />
        <ConsentRow
          checked={terms}
          label="I agree to the Terms and Privacy Policy"
          onPress={() => setTerms(!terms)}
        />
        <View style={styles.links}>
          <Pressable onPress={() => Platform.OS === 'web' ? window.open('/terms', '_blank', 'noopener') : router.push('/settings/legal')}>
            <AppText size="small" style={styles.link}>
              Terms
            </AppText>
          </Pressable>
          <AppText size="small" tone="muted">
            and
          </AppText>
          <Pressable onPress={() => Platform.OS === 'web' ? window.open('/privacy', '_blank', 'noopener') : router.push('/settings/legal')}>
            <AppText size="small" style={styles.link}>
              Privacy Policy
            </AppText>
          </Pressable>
        </View>
        {error ? (
          <AppText accessibilityRole="alert" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <View style={styles.bottom}>
          <Button
            disabled={saving}
            label={
              saving ? 'Saving…' : 'Continue to phone'
            }
            onPress={() => void continueToVerification()}
          />
          <Pressable onPress={() => router.replace('/search')} style={styles.browse}>
            <AppText size="small" style={styles.link}>
              Keep browsing
            </AppText>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

function ConsentRow({
  checked,
  label,
  onPress,
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={styles.consent}
    >
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? (
          <Check color={colors.black} size={sizes.iconXs} strokeWidth={border.strong} />
        ) : null}
      </View>
      <AppText style={styles.consentText}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: spacing.md, padding: 20 },
  icon: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  copy: { gap: spacing.sm },
  consent: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 56,
    padding: spacing.sm,
  },
  consentText: { flex: 1 },
  box: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.sm,
    borderWidth: border.width,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  boxChecked: { backgroundColor: colors.yellow },
  links: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  link: { textDecorationLine: 'underline' },
  error: { color: colors.error },
  bottom: { gap: spacing.sm, marginTop: 'auto' },
  browse: { alignItems: 'center', minHeight: 44, justifyContent: 'center' },
});
