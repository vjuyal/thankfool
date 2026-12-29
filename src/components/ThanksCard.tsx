import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import type { ChatThanks } from '@/src/lib/thanks';
import { border, colors, radius, spacing } from '@/src/theme';

export function ThanksCard({
  busy,
  onTogglePublished,
  otherName,
  thanks,
}: {
  busy?: boolean;
  onTogglePublished?: (published: boolean) => void;
  otherName: string;
  thanks: ChatThanks;
}) {
  const shared = Boolean(thanks.publishedAt);
  return (
    <View style={styles.card}>
      <AppText size="label">
        {thanks.viewerIsGiver ? `${otherName} said thanks` : `You thanked ${otherName}`}
      </AppText>
      {thanks.body ? (
        <AppText size="input">{`${thanks.emoji ? `${thanks.emoji} ` : ''}${thanks.body}`}</AppText>
      ) : thanks.emoji ? (
        <AppText style={styles.emoji}>{thanks.emoji}</AppText>
      ) : null}
      {thanks.viewerIsGiver ? (
        thanks.body ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => onTogglePublished?.(!shared)}
            style={({ pressed }) => [styles.action, (pressed || busy) && styles.pressed]}
          >
            <AppText size="small">{shared ? 'Shown on your profile' : 'Show on my profile'}</AppText>
          </Pressable>
        ) : (
          <AppText size="tiny" tone="muted">
            Only a written thank you can go on your profile.
          </AppText>
        )
      ) : (
        <View style={styles.footerRow}>
          <AppText size="tiny" style={styles.grow} tone="muted">
            {shared
              ? `${otherName} shared this. Your name is not on it.`
              : `Only ${otherName} can see this.`}
          </AppText>
          {shared ? (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => onTogglePublished?.(false)}
              style={({ pressed }) => [(pressed || busy) && styles.pressed]}
            >
              <AppText size="tiny">Take it down</AppText>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // A note, not a review: it separates from the thread by tone, not by shouting.
  card: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    gap: spacing.sm,
    padding: spacing.md,
  },
  grow: { flex: 1 },
  footerRow: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  emoji: { fontSize: 30, lineHeight: 38 },
  action: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  pressed: { opacity: 0.65 },
});
