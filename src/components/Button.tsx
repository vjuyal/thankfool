import { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, ViewStyle } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: 'yellow' | 'white' | 'black';
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({
  label,
  onPress,
  icon: Icon,
  variant = 'yellow',
  disabled,
  style,
}: ButtonProps) {
  const backgroundColor =
    variant === 'yellow'
      ? colors.yellow
      : variant === 'black'
        ? colors.black
        : colors.white;
  const textTone = variant === 'black' ? 'yellow' : 'default';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      {Icon ? (
        <Icon
          color={variant === 'black' ? colors.yellow : colors.black}
          size={sizes.iconSm}
        />
      ) : null}
      <AppText tone={textTone}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    height: sizes.button,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
});
