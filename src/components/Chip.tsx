import { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type ChipProps = {
  label: string;
  icon: LucideIcon;
  selected?: boolean;
  compact?: boolean;
  strongSelected?: boolean;
  onPress?: () => void;
};

export function Chip({ label, icon: Icon, selected, compact, strongSelected, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        compact && styles.compact,
        selected && styles.selected,
        selected && strongSelected && styles.strongSelected,
        pressed && styles.pressed,
      ]}
    >
      <Icon color={colors.black} size={sizes.iconXs} strokeWidth={border.width} />
      <AppText size="small">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    height: sizes.categoryChip,
    paddingHorizontal: spacing.md,
  },
  selected: {
    backgroundColor: colors.yellow,
    borderColor: colors.black,
  },
  strongSelected: { borderWidth: border.strong },
  compact: { height: 28, paddingHorizontal: spacing.sm },
  pressed: { opacity: 0.65 },
});
