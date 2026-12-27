import { Droplets } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';

import { formatDistance } from '@/src/lib/format';
import { PendingWaterAsk } from '@/src/lib/water-availability';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export function WaterAskRingCard({
  answering,
  ask,
  error,
  onAnswer,
}: {
  answering: boolean;
  ask: PendingWaterAsk;
  error?: string;
  onAnswer: (accepted: boolean) => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="alert"
      style={[styles.card, { top: insets.top + spacing.md }]}
    >
      <View style={styles.heading}>
        <View style={styles.icon}>
          <Droplets
            color={colors.waterInk}
            size={sizes.iconMd}
            strokeWidth={border.width}
          />
        </View>
        <View style={styles.copy}>
          <AppText size="input">{ask.askerFirstName} is asking for water</AppText>
          <AppText tone="muted">
            {ask.distanceM !== undefined
              ? `${formatDistance(ask.distanceM)} away · just now`
              : 'Just now'}
          </AppText>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityLabel={`Tell ${ask.askerFirstName} yes, come by`}
          disabled={answering}
          onPress={() => onAnswer(true)}
          style={({ pressed }) => [
            styles.action,
            styles.accept,
            (pressed || answering) && styles.pressed,
          ]}
        >
          <AppText size="small">Yes come by</AppText>
        </Pressable>
        <Pressable
          accessibilityLabel={`Tell ${ask.askerFirstName} not right now`}
          disabled={answering}
          onPress={() => onAnswer(false)}
          style={({ pressed }) => [
            styles.action,
            styles.decline,
            (pressed || answering) && styles.pressed,
          ]}
        >
          <AppText size="small">Not right now</AppText>
        </Pressable>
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
  card: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.lg,
    borderWidth: border.width,
    gap: spacing.sm,
    left: spacing.md,
    padding: spacing.sm,
    position: 'absolute',
    right: spacing.md,
    zIndex: 1000,
  },
  heading: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.waterSurface,
    borderRadius: radius.md,
    height: sizes.cardIcon,
    justifyContent: 'center',
    width: sizes.cardIcon,
  },
  copy: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.xs },
  action: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  accept: {
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderWidth: border.strong,
  },
  decline: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderWidth: border.width,
  },
  error: { color: colors.error },
  pressed: { opacity: 0.55 },
});
