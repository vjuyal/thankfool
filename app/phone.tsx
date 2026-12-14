import { router } from 'expo-router';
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

import { AppText, Button, Chip, Screen } from '@/src/components';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { border, colors, layout, radius, sizes, spacing, typography } from '@/src/theme';

function normalizePhone(raw: string, countryCode: '+1' | '+91') {
  const digits = raw.replace(/\D/g, '');
  const countryDigits = countryCode.slice(1);
  return digits.startsWith(countryDigits) ? `+${digits}` : `${countryCode}${digits}`;
}

export default function PhoneScreen() {
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState<'+1' | '+91'>('+91');
  const ageConfirmed = true;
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
    const normalized = normalizePhone(phone, countryCode);
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Enter a complete phone number.');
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
        <View style={styles.top}>
          <View accessibilityLabel="Step 1 of 4" style={styles.progress}>
            <View style={styles.progressActive} />
            {[1, 2, 3].map((item) => (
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
                accessibilityLabel="Country code"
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
                keyboardType="phone-pad"
                onChangeText={setPhone}
                placeholder={countryCode === '+91' ? '98765 43210' : '408 555 0142'}
                placeholderTextColor={colors.black}
                style={styles.input}
                value={phone}
              />
            </View>
            <AppText>{"We text you a code. That's it."}</AppText>
          </View>
        </View>
        <View style={styles.bottom}>
          {error ? (
            <AppText accessibilityRole="alert" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <Pressable
            style={styles.privateCard}
          >
            <Lock color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
            <AppText style={styles.privateCopy}>
              Your number stays private. 18+ only.
            </AppText>
          </Pressable>
          <Button
            disabled={sending}
            icon={ArrowRight}
            label={sending ? 'Sending…' : 'Send code'}
            onPress={() => void sendCode()}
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
