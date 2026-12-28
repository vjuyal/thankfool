import { useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';

import { requestEmailCode, requestEmailLink } from '@/src/lib/email-auth';
import { supabase } from '@/src/lib/supabase';
import { border, colors, radius, sizes, spacing, typography } from '@/src/theme';

const web = Platform.OS === 'web';
export function EmailSignIn({
  onClose,
  returnTo,
}: {
  onClose: () => void;
  returnTo: string;
}) {
  const [stage, setStage] = useState<'email' | 'sent'>('email');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const address = email.trim().toLowerCase();
  const sendEmail = async () => {
    if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const { error } = web
        ? await requestEmailLink(supabase.auth, address, returnTo)
        : await requestEmailCode(supabase.auth, address);
      if (error) {
        setError(
          error.status === 429
            ? 'Please wait a minute before requesting another email.'
            : 'Could not send the email. Check your email address and try again.',
        );
        return;
      }
      setToken('');
      setStage('sent');
    } catch {
      setError('Could not send the email. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (busy || token.length !== 6) return;
    setBusy(true);
    setError(undefined);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: address,
        token,
        type: 'email',
      });
      if (error || !data.session)
        setError('That code is invalid or expired. Try again or request a new code.');
    } catch {
      setError('Could not verify the code. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AppText size="title" accessibilityRole="header" style={styles.title}>
        {stage === 'email'
          ? 'Sign in with email'
          : web
            ? 'Check your email'
            : 'Enter your code'}
      </AppText>
      <AppText tone="muted" style={styles.description}>
        {stage === 'email'
          ? web
            ? 'We’ll email you a sign-in link.'
            : "We'll send a six-digit code to your inbox."
          : web
            ? 'Open the link sent to ' + address + ' in this browser to sign in.'
            : 'Enter the six-digit code sent to ' + address + '.'}
      </AppText>

      {stage === 'email' ? (
        <>
          <TextInput
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            editable={!busy}
            keyboardType="email-address"
            onChangeText={setEmail}
            onSubmitEditing={() => void sendEmail()}
            placeholder="Email address"
            placeholderTextColor={colors.bodyMuted}
            returnKeyType="send"
            style={styles.input}
            value={email}
          />
          <Button
            label={busy ? 'Sending…' : web ? 'Send magic link' : 'Send code'}
            disabled={busy || !address} disabledReason={!address ? "Enter your email address." : undefined}
            onPress={() => void sendEmail()}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={styles.link}
            onPress={() => {
              onClose();
              setError(undefined);
            }}
          >
            <AppText size="small">Back to sign in</AppText>
          </Pressable>
        </>
      ) : (
        <>
          {!web && (
            <>
              <TextInput
                accessibilityLabel="Six-digit code"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                editable={!busy}
                keyboardType="number-pad"
                maxLength={6}
                onChangeText={(s) => setToken(s.replace(/\D/g, '').slice(0, 6))}
                onSubmitEditing={() => void verify()}
                placeholder="000000"
                placeholderTextColor={colors.outline}
                returnKeyType="done"
                style={[styles.input, styles.code]}
                value={token}
              />
              <Button
                label={busy ? 'Checking…' : 'Verify code'}
                disabled={busy || token.length !== 6} disabledReason={token.length!==6 ? "Enter all six digits." : undefined}
                onPress={() => void verify()}
              />
            </>
          )}
          <View style={styles.links}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                setToken('');
                setError(undefined);
                setStage('email');
              }}
              style={styles.link}
            >
              <AppText size="small">Change email</AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void sendEmail()}
              style={styles.link}
            >
              <AppText size="small">{web ? 'Resend link' : 'Resend code'}</AppText>
            </Pressable>
          </View>
        </>
      )}
      {error ? (
        <AppText accessibilityRole="alert" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </>
  );
}
const styles = StyleSheet.create({
  title: { textAlign: 'center', paddingHorizontal: 32, marginTop: spacing.xs },
  description: { textAlign: 'center', marginBottom: spacing.xs },
  input: {
    height: sizes.input,
    borderRadius: radius.md,
    borderWidth: border.width,
    borderColor: colors.outlineVariant,
    paddingHorizontal: spacing.md,
    fontFamily: typography.family,
    fontSize: typography.input,
    color: colors.black,
    backgroundColor: colors.white,
  },
  code: {
    fontFamily: typography.monoFamily,
    fontSize: 22,
    letterSpacing: 6,
    textAlign: 'center',
  },
  link: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  links: { flexDirection: 'row', justifyContent: 'space-evenly', gap: spacing.sm },

  error: { color: colors.error, textAlign: 'center' },
});
