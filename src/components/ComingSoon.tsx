import { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { BottomBar } from './BottomBar';
import { Screen } from './Screen';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

export function ComingSoon({
  active,
  icon: Icon,
  title,
  detail,
}: {
  active: 'posts' | 'chat' | 'profile';
  icon: LucideIcon;
  title: string;
  detail: string;
}) {
  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="heading">{title}</AppText>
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
        <AppText size="small" style={styles.detail}>
          {detail}
        </AppText>
      </View>
      <BottomBar active={active} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md },
  center: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  icon: {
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
  highlight: { backgroundColor: colors.yellow },
  detail: { marginTop: spacing.sm, textAlign: 'center' },
});
