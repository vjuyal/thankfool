import { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  variant?: 'yellow' | 'white' | 'black';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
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
    <View style={[styles.container, style]}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          variant === 'white' && styles.secondary,
          { backgroundColor, opacity: disabled ? 0.45 : pressed ? 0.72 : 1 },
        ]}
      >
        {Icon ? (
          <Icon
            color={variant === 'black' ? colors.yellow : colors.black}
            size={sizes.iconSm}
          />
        ) : null}
        <AppText size="label" tone={textTone}>{label}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch', height: sizes.button },
  button: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    flexDirection: 'row',
    gap: spacing.sm,
    height: sizes.button,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  secondary: { borderColor: colors.outlineVariant, borderWidth: border.width },
});
