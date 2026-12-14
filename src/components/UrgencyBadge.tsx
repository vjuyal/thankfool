import { LucideIcon, Zap } from 'lucide-react-native';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

export function UrgencyBadge({
  icon: Icon = Zap,
  label = 'Going fast',
  showIcon = true,
  style,
}: {
  icon?: LucideIcon;
  label?: string;
  showIcon?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.badge, style]}>
      {showIcon ? (
        <Icon color={colors.yellow} size={sizes.iconXs} strokeWidth={border.strong} />
      ) : null}
      <AppText size="small" style={styles.label}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: spacing.xxs,
    minHeight: 34,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  label: { color: colors.surface },
});
