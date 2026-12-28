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
  disabledReason?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  icon: Icon,
  variant = 'yellow',
  disabled, disabledReason,
  style,
}: ButtonProps) {
  const backgroundColor =
    variant === 'yellow'
      ? colors.yellow
      : variant === 'black'
        ? colors.black
        : colors.white;
  const textTone = !disabled && variant === 'black' ? 'yellow' : 'default';
  return (
    <View style={[styles.container, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{disabled:!!disabled}} accessibilityHint={disabled ? disabledReason : undefined} disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          variant === 'white' && styles.secondary,
          { backgroundColor, opacity: pressed && !disabled ? 0.72 : 1 }, disabled && styles.disabled,
        ]}
      >
        {Icon ? (
          <Icon
            color={!disabled && variant === 'black' ? colors.yellow : colors.black}
            size={sizes.iconSm}
          />
        ) : null}
        <AppText size="label" tone={textTone}>{label}</AppText>
      </Pressable>
      {disabled && disabledReason ? <AppText size="small" style={styles.reason}>{disabledReason}</AppText>:null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch', minHeight: sizes.button },
  disabled: {backgroundColor:colors.surfaceLow, borderColor:colors.muted},
  reason:{ textAlign:'center',marginTop:spacing.xs },
  button: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: sizes.button,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  secondary: { borderColor: colors.outlineVariant, borderWidth: border.width },
});
