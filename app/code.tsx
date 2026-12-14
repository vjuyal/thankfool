import { router, useLocalSearchParams } from 'expo-router';
import { Check, Clock3 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import { border, colors, layout, radius, sizes, spacing, typography } from '@/src/theme';

export default function CodeScreen() {
  const params = useLocalSearchParams<{ phone?: string }>();
  const phone = params.phone ?? '';
  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(24);
  const refs = useRef<(React.ElementRef<typeof TextInput> | null)[]>([]);
  const token = useMemo(() => digits.join(''), [digits]);

  useEffect(() => {
    if (resendIn === 0) return;
    const timer = setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const updateDigit = (value: string, index: number) => {
    const next = [...digits];
    next[index] = value.slice(-1);
    setDigits(next);
    if (value && index < refs.current.length - 1) refs.current[index + 1]?.focus();
  };

  const verify = async () => {
    if (token.length !== 6) {
      setError('Enter all six digits.');
      return;
    }
    setVerifying(true);
    setError(null);
    const { data, error: verifyError } = await supabase.auth.verifyOtp({
      phone,
      token,
      type: 'sms',
    });
    if (verifyError) {
      setVerifying(false);
      setError(verifyError.message);
      return;
    }
    if (data.user) {
      await supabase.from('users').update({ age_confirmed: true }).eq('id', data.user.id);
    }
    setVerifying(false);
    router.replace('/search');
  };

  const resend = async () => {
    if (resendIn > 0 || !phone) return;
    setError(null);
    const { error: resendError } = await supabase.auth.signInWithOtp({ phone });
    if (resendError) {
      setError(resendError.message);
      return;
    }
    setResendIn(24);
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
            <View style={styles.progressRest} />
            <View style={styles.progressRest} />
          </View>
          <View style={styles.main}>
            <View style={styles.heading}>
              <AppText size="title">
                Enter the{`\n`}
                <AppText size="title" style={styles.highlight}>
                  code.
                </AppText>
              </AppText>
              <AppText>Sent to {phone}</AppText>
            </View>
            <View style={styles.otpBlock}>
              <View style={styles.codeRow}>
                {digits.map((digit, index) => (
                  <TextInput
                    accessibilityLabel={`Code digit ${index + 1}`}
                    key={index}
                    keyboardType="number-pad"
                    maxLength={1}
                    onChangeText={(value) => updateDigit(value, index)}
                    ref={(ref) => {
                      refs.current[index] = ref;
                    }}
                    selectTextOnFocus
                    style={[styles.codeInput, digit && styles.codeFilled]}
                    value={digit}
                  />
                ))}
              </View>
              <Pressable
                disabled={resendIn > 0}
                onPress={() => void resend()}
                style={styles.resend}
              >
                <Clock3
                  color={colors.black}
                  size={sizes.iconXs}
                  strokeWidth={border.width}
                />
                <AppText size="small">
                  {resendIn > 0
                    ? `Resend in 0:${String(resendIn).padStart(2, '0')}`
                    : 'Resend code'}
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
        <View style={styles.bottom}>
          <Pressable onPress={() => router.back()}>
            <AppText size="small" style={styles.link}>
              Wrong number?
            </AppText>
          </Pressable>
          {error ? (
            <AppText accessibilityRole="alert" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <Button
            disabled={verifying}
            icon={Check}
            label={verifying ? 'Checking…' : 'Verify'}
            onPress={() => void verify()}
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
  main: { gap: spacing.lg },
  heading: { gap: spacing.xs },
  highlight: {
    backgroundColor: colors.yellow,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  otpBlock: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.xs },
  codeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'space-between',
  },
  codeInput: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: 1,
    color: colors.black,
    fontFamily: typography.monoFamily,
    fontSize: typography.heading,
    height: sizes.otpBox,
    textAlign: 'center',
    width: layout.otpBoxWidth,
  },
  codeFilled: {
    backgroundColor: colors.softYellow,
    borderColor: colors.black,
    borderWidth: border.width,
  },
  resend: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  bottom: { alignItems: 'stretch', gap: spacing.md },
  link: { textAlign: 'center', textDecorationLine: 'underline' },
  error: {
    backgroundColor: colors.errorContainer,
    borderColor: colors.black,
    borderRadius: radius.sm,
    borderWidth: border.width,
    padding: spacing.xs,
    textAlign: 'center',
  },
});
