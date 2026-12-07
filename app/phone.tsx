import { router } from 'expo-router';
import { ArrowRight, Check, Gift, Lock } from 'lucide-react-native';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { AppText, Button, Card, Chip, Screen } from '@/src/components';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { border, colors, layout, radius, sizes, spacing, typography } from '@/src/theme';

function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, '');
  return digits.startsWith('1') ? `+${digits}` : `+1${digits}`;
}

export default function PhoneScreen() {
  const [phone, setPhone] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    if (!ageConfirmed) {
      setError('Confirm that you are 18 or older to continue.');
      return;
    }
    if (!isSupabaseConfigured) {
      setError('Add the Supabase values from .env.example to .env first.');
      return;
    }
    const normalized = normalizePhone(phone);
    if (normalized.length < 12) {
      setError('Enter a complete US phone number.');
      return;
    }
    setSending(true);
    setError(null);
    const { error: authError } = await supabase.auth.signInWithOtp({
      phone: normalized,
      options: { data: { age_confirmed: true } },
    });
    setSending(false);
    if (authError) {
      setError(authError.message);
      return;
    }
    router.push({ pathname: '/code', params: { phone: normalized } });
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.page}
      >
        <Chip icon={Gift} label="Free. Nearby." selected />
        <View style={styles.heading}>
          <AppText size="authTitle">Be Thankfool.</AppText>
          <AppText size="authTitle" style={styles.highlight}>
            {"It's priceless."}
          </AppText>
        </View>
        <AppText size="small">YOUR PHONE NUMBER</AppText>
        <View style={styles.phoneRow}>
          <View style={styles.prefix}>
            <AppText size="input">+1</AppText>
          </View>
          <TextInput
            accessibilityLabel="Phone number"
            keyboardType="phone-pad"
            onChangeText={setPhone}
            placeholder="408 555 0142"
            placeholderTextColor={colors.bodyMuted}
            style={styles.input}
            value={phone}
          />
        </View>
        <AppText size="small">{"We text you a code. That's it."}</AppText>
        <Pressable
          onPress={() => setAgeConfirmed((value) => !value)}
          style={styles.checkboxRow}
        >
          <View style={[styles.checkbox, ageConfirmed && styles.checkboxChecked]}>
            {ageConfirmed ? <Check color={colors.black} size={sizes.iconSm} /> : null}
          </View>
          <AppText size="small">I confirm I am 18 or older.</AppText>
        </Pressable>
        {error ? (
          <AppText size="small" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <Card style={styles.privateCard}>
          <Lock color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          <AppText size="small">Your number stays private.{`\n`}18+ only.</AppText>
        </Card>
        <Button
          disabled={sending}
          icon={ArrowRight}
          label={sending ? 'Sending…' : 'Send code'}
          onPress={() => void sendCode()}
          style={styles.fullWidth}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'flex-start', flex: 1, gap: spacing.md, padding: spacing.lg },
  heading: { marginVertical: spacing.md },
  highlight: {
    alignSelf: 'flex-start',
    backgroundColor: colors.yellow,
    paddingHorizontal: spacing.xxs,
    paddingVertical: spacing.xxs,
  },
  phoneRow: { flexDirection: 'row', gap: spacing.sm, width: layout.full },
  prefix: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.md,
    borderWidth: border.width,
    height: sizes.input,
    justifyContent: 'center',
    width: sizes.stateIcon,
  },
  input: {
    borderColor: colors.black,
    borderRadius: radius.md,
    borderWidth: border.width,
    color: colors.black,
    flex: 1,
    fontFamily: typography.family,
    fontSize: typography.input,
    height: sizes.input,
    paddingHorizontal: spacing.md,
  },
  checkboxRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.sm,
    borderWidth: border.width,
    height: sizes.iconLg,
    justifyContent: 'center',
    width: sizes.iconLg,
  },
  checkboxChecked: { backgroundColor: colors.yellow },
  error: { color: colors.black, backgroundColor: colors.yellow, padding: spacing.xs },
  privateCard: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 'auto',
    width: layout.full,
  },
  fullWidth: { width: layout.full },
});
