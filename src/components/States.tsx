import {
  LucideIcon,
  MapPin,
  PackageOpen,
  TriangleAlert,
  WifiOff,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';

import { border, colors, layout, radius, sizes, spacing } from '@/src/theme';

type StateProps = {
  title?: string;
  highlighted?: string;
  detail?: string;
  action?: string;
  onAction: () => void;
  icon?: LucideIcon;
  compact?: boolean;
};

export function EmptyState({
  title = 'Nothing',
  highlighted = 'here yet.',
  detail = 'No gives or needs nearby. Be the first.',
  action = 'Post a give',
  onAction,
  icon = PackageOpen,
}: StateProps) {
  return (
    <CenteredState
      action={action}
      icon={icon}
      title={title}
      highlighted={highlighted}
      detail={detail}
      onAction={onAction}
    />
  );
}

export function ErrorState({
  title = 'That',
  highlighted = "didn't work.",
  detail = 'Our bad. Give it another go.',
  action = 'Retry',
  onAction,
  icon = TriangleAlert,
}: StateProps) {
  return (
    <CenteredState
      action={action}
      detail={detail}
      highlighted={highlighted}
      icon={icon}
      onAction={onAction}
      title={title}
    />
  );
}

export function OfflineState(props: Pick<StateProps, 'onAction'>) {
  return (
    <ErrorState
      {...props}
      action="Try again"
      detail="Check your connection."
      highlighted="offline."
      icon={WifiOff}
      title="You're"
    />
  );
}

export function LocationOffState(props: Pick<StateProps, 'onAction'>) {
  return (
    <ErrorState
      {...props}
      action="Turn on location"
      detail="Turn on location to see gives and needs near you."
      highlighted="are you?"
      icon={MapPin}
      title="Where"
    />
  );
}

export function LoadingState() {
  return (
    <View accessibilityLabel="Loading nearby posts" style={styles.loading}>
      {[1, 2, 3, 4].map((item) => (
        <Card key={item} style={styles.skeletonCard}>
          <View style={styles.skeletonIcon} />
          <View style={styles.skeletonLines}>
            <View style={styles.skeletonLong} />
            <View style={styles.skeletonShort} />
          </View>
        </Card>
      ))}
    </View>
  );
}

export function CenteredState({
  action,
  detail,
  highlighted,
  icon: Icon = PackageOpen,
  compact,
  onAction,
  title,
}: StateProps & {action:string}) {
  return (
    <View style={[styles.centered, compact && styles.compact]}>
      <View style={[styles.stateIcon, compact && styles.compactIcon]}>
        <Icon color={colors.black} size={compact ? 24 : 40} strokeWidth={border.strong} />
      </View>
      <AppText size="title" style={[styles.centerText, compact ? styles.compactTitle : styles.headline]}>
        {title}{' '}
        <AppText size={compact ? "heading" : "title"} style={styles.highlight}>
          {highlighted}
        </AppText>
      </AppText>
      <AppText style={styles.centerText} tone="muted">
        {detail}
      </AppText>

        <Button label={action} onPress={onAction} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    flexGrow: 1, flexShrink:1,
    gap: spacing.md,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  compact: { flexGrow: 0, flexShrink: 1, padding: spacing.sm, paddingBottom: spacing.sm, gap: spacing.xs },
  compactIcon: { height: 46, width: 46 },
  compactTitle: { fontSize: 20, lineHeight: 26 },
  stateIcon: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: 96,
    justifyContent: 'center',
    width: 96,
  },
  centerText: { textAlign: 'center' },
  headline: { fontSize: 26, lineHeight: 32 },
  highlight: {
    backgroundColor: colors.yellow,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  action: {
    marginTop: spacing.xs,
    width: layout.full,
  },
  loading: { gap: spacing.sm, padding: spacing.md },
  skeletonCard: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  skeletonIcon: {
    backgroundColor: colors.skeleton,
    borderRadius: radius.sm,
    height: sizes.cardIcon,
    width: sizes.cardIcon,
  },
  skeletonLines: { flexGrow:1, flexShrink:1, gap: spacing.xs },
  skeletonLong: {
    backgroundColor: colors.skeleton,
    borderRadius: radius.pill,
    height: spacing.sm,
    width: layout.skeletonLongWidth,
  },
  skeletonShort: {
    backgroundColor: colors.skeleton,
    borderRadius: radius.pill,
    height: spacing.sm,
    width: layout.skeletonShortWidth,
  },
});
