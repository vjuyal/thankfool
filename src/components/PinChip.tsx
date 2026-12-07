import { LucideIcon } from 'lucide-react-native';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type PinChipProps = {
  icon: LucideIcon;
  label: string;
  inverted?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function PinChip({ icon: Icon, label, inverted, style }: PinChipProps) {
  return (
    <View style={[styles.chip, inverted && styles.inverted, style]}>
      <Icon
        color={inverted ? colors.yellow : colors.black}
        size={sizes.pinIcon}
        strokeWidth={border.width}
      />
      <AppText numberOfLines={1} size="tiny" tone={inverted ? 'yellow' : 'default'}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    height: sizes.pinChip,
    paddingHorizontal: spacing.xs,
    position: 'absolute',
    zIndex: 1,
  },
  inverted: { backgroundColor: colors.black },
});
