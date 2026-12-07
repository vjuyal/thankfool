import { router, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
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
  const refs = useRef<(React.ElementRef<typeof TextInput> | null)[]>([]);
  const token = useMemo(() => digits.join(''), [digits]);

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

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.page}
      >
        <View style={styles.progress}>
          <View style={styles.progressActive} />
          <View style={styles.progressRest} />
          <View style={styles.progressRest} />
        </View>
        <AppText size="title">
          Enter the{`\n`}
          <AppText size="title" style={styles.highlight}>
            code.
          </AppText>
        </AppText>
        <AppText size="small">Sent to {phone}</AppText>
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
        <Pressable onPress={() => router.back()}>
          <AppText size="small" style={styles.link}>
            Wrong number?
          </AppText>
        </Pressable>
        {error ? (
          <AppText size="small" style={styles.error}>
            {error}
          </AppText>
        ) : null}
        <Button
          disabled={verifying}
          icon={Check}
          label={verifying ? 'Checking…' : 'Verify'}
          onPress={() => void verify()}
          style={styles.button}
        />
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: spacing.md, padding: spacing.lg },
  progress: { flexDirection: 'row', gap: spacing.xs },
  progressActive: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    flex: 1,
    height: border.width * 2,
  },
  progressRest: {
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flex: 1,
    height: border.width * 2,
  },
  highlight: { backgroundColor: colors.yellow },
  codeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  codeInput: {
    borderColor: colors.black,
    borderRadius: radius.md,
    borderWidth: border.width,
    color: colors.black,
    fontFamily: typography.family,
    fontSize: typography.heading,
    height: sizes.otpBox,
    textAlign: 'center',
    width: layout.otpBoxWidth,
  },
  codeFilled: { backgroundColor: colors.yellow },
  link: { textAlign: 'center', textDecorationLine: 'underline' },
  error: { backgroundColor: colors.yellow, padding: spacing.xs, textAlign: 'center' },
  button: { marginTop: 'auto' },
});
