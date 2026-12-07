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
  onAction?: () => void;
  icon?: LucideIcon;
};

export function EmptyState({
  title = 'Nothing',
  highlighted = 'here yet.',
  detail = 'No gives or needs nearby. Be the first.',
}: StateProps) {
  return (
    <CenteredState
      icon={PackageOpen}
      title={title}
      highlighted={highlighted}
      detail={detail}
    />
  );
}

export function ErrorState({
  title = 'That',
  highlighted = "didn't work.",
  detail = 'Our bad. Give it another go.',
  action = 'Retry',
  onAction = () => undefined,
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

function CenteredState({
  action,
  detail,
  highlighted,
  icon: Icon = PackageOpen,
  onAction,
  title,
}: StateProps) {
  return (
    <View style={styles.centered}>
      <View style={styles.stateIcon}>
        <Icon color={colors.black} size={sizes.iconHero} strokeWidth={border.width} />
      </View>
      <AppText size="title" style={styles.centerText}>
        {title}{' '}
        <AppText size="title" style={styles.highlight}>
          {highlighted}
        </AppText>
      </AppText>
      <AppText size="small" style={styles.centerText}>
        {detail}
      </AppText>
      {action && onAction ? (
        <Button label={action} onPress={onAction} style={styles.action} variant="black" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  stateIcon: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.stateIcon,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: sizes.stateIcon,
  },
  centerText: { textAlign: 'center' },
  highlight: { backgroundColor: colors.yellow },
  action: {
    bottom: spacing.md,
    left: spacing.md,
    position: 'absolute',
    right: spacing.md,
  },
  loading: { gap: spacing.sm, padding: spacing.md },
  skeletonCard: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  skeletonIcon: {
    backgroundColor: colors.skeleton,
    borderRadius: radius.sm,
    height: sizes.cardIcon,
    width: sizes.cardIcon,
  },
  skeletonLines: { flex: 1, gap: spacing.xs },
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
