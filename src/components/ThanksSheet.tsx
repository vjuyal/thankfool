import { Heart, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';

import { THANKS_MAX_LENGTH } from '@/src/lib/thanks';
import { border, colors, radius, sizes, spacing, typography } from '@/src/theme';

export const THANKS_EMOJI = ['❤️', '🙏', '😊', '✨'] as const;

export function ThanksSheet({
  error,
  onClose,
  onSubmit,
  pending,
  prefill,
  recipientName,
}: {
  error?: string;
  onClose: () => void;
  onSubmit: (body: string | undefined, emoji: string | undefined) => void;
  pending?: boolean;
  prefill: string;
  recipientName: string;
}) {
  // Mounted fresh each time, so every opening starts from the same filled-in
  // sentence rather than last time's.
  const [body, setBody] = useState(prefill);
  const [emoji, setEmoji] = useState<string>();

  // The emoji adds to the sentence rather than replacing it, so the fastest
  // path still sends something a person wrote.
  const pickEmoji = (next: string) => {
    setEmoji((current) => (current === next ? undefined : next));
  };

  const trimmed = body.trim();
  const tooLong = trimmed.length > THANKS_MAX_LENGTH;
  const ready = (trimmed.length > 0 || Boolean(emoji)) && !tooLong;

  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible>
      <View style={styles.scrim}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.close}>
            <X color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          </Pressable>
          <View style={styles.icon}>
            <Heart color={colors.black} size={sizes.iconLg} strokeWidth={border.width} />
          </View>
          <AppText size="heading" style={styles.center}>
            Say thanks to {recipientName}
          </AppText>
          <AppText size="small" style={styles.center} tone="muted">
            Only {recipientName} will see this.
          </AppText>
          <AppText size="tiny" style={[styles.center, styles.reassurance]} tone="muted">
            If they share it later, your name will not be on it.
          </AppText>
          <View style={styles.emojiRow}>
            {THANKS_EMOJI.map((option) => (
              <Pressable
                accessibilityLabel={`Thank with ${option}`}
                accessibilityRole="button"
                accessibilityState={{ selected: emoji === option }}
                key={option}
                onPress={() => pickEmoji(option)}
                style={({ pressed }) => [
                  styles.emojiButton,
                  emoji === option && styles.emojiButtonOn,
                  pressed && styles.pressed,
                ]}
              >
                <AppText style={styles.emoji}>{option}</AppText>
              </Pressable>
            ))}
          </View>
          <TextInput
            accessibilityLabel="Your thank you"
            multiline
            onChangeText={setBody}
            placeholder={prefill}
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={body}
          />
          {trimmed.length > 0 || tooLong ? (
            <View style={styles.footer}>
              <AppText size="tiny" tone="muted">
                {trimmed.length}/{THANKS_MAX_LENGTH}
              </AppText>
              {tooLong ? (
                <AppText size="tiny" style={styles.error}>
                  Too long
                </AppText>
              ) : null}
            </View>
          ) : null}
          {error ? (
            <AppText accessibilityRole="alert" size="small" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <Button
            disabled={pending || !ready}
            label={pending ? 'Sending…' : 'Send'}
            onPress={() => onSubmit(trimmed || undefined, emoji)}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(43,33,24,0.35)', flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopColor: colors.black,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
    paddingHorizontal: 20,
    paddingTop: spacing.md,
  },
  handle: { alignSelf: 'center', backgroundColor: colors.outlineVariant, borderRadius: radius.pill, height: 4, width: 40 },
  close: { alignItems: 'center', height: 44, justifyContent: 'center', position: 'absolute', right: 12, top: 12, width: 44 },
  icon: { alignItems: 'center', alignSelf: 'center', backgroundColor: colors.softYellow, borderRadius: radius.pill, height: 64, justifyContent: 'center', marginTop: spacing.sm, width: 64 },
  center: { textAlign: 'center' },
  reassurance: { marginTop: -spacing.xxs },
  emojiRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  emojiButton: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  emojiButtonOn: {
    backgroundColor: colors.softYellow,
    borderColor: colors.black,
    borderWidth: border.strong,
  },
  emoji: { fontSize: 24, lineHeight: 30 },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    color: colors.black,
    fontFamily: typography.family,
    fontSize: typography.input,
    minHeight: 96,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    textAlignVertical: 'top',
  },
  footer: { flexDirection: 'row', justifyContent: 'space-between' },
  pressed: { opacity: 0.65 },
  error: { color: colors.error },
});
