import { LucideIcon } from 'lucide-react-native';
import { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { BottomBar } from './BottomBar';
import { Screen } from './Screen';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

export function ComingSoon({
  active,
  children,
  icon: Icon,
  title,
  detail,
}: PropsWithChildren<{
  active: 'posts' | 'chat' | 'profile';
  icon: LucideIcon;
  title: string;
  detail: string;
}>) {
  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="display">{title}</AppText>
      </View>
      <View style={styles.center}>
        <View style={styles.icon}>
          <Icon color={colors.black} size={sizes.iconHero} strokeWidth={border.width} />
        </View>
        <AppText size="title">
          Coming{' '}
          <AppText size="title" style={styles.highlight}>
            soon.
          </AppText>
        </AppText>
        <AppText size="small" style={styles.detail} tone="muted">
          {detail}
        </AppText>
        {children}
      </View>
      <BottomBar active={active} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 20 },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    paddingBottom: sizes.bottomBarClearance,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: 96,
    justifyContent: 'center',
    marginBottom: spacing.md,
    width: 96,
  },
  highlight: {
    backgroundColor: colors.yellow,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  detail: { marginTop: spacing.sm, textAlign: 'center' },
});
