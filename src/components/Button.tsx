import { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from './AppText';

import { border, colors, offset, radius, sizes, spacing } from '@/src/theme';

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
  const hasOffset = variant !== 'black';

  return (
    <View
      style={[
        styles.container,
        { height: sizes.button + (hasOffset ? offset.button : spacing.none) },
        style,
      ]}
    >
      {hasOffset ? <View pointerEvents="none" style={styles.offset} /> : null}
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor, opacity: disabled ? 0.45 : 1 },
          pressed && hasOffset && styles.pressedOffset,
          pressed && !hasOffset && styles.pressedBlack,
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: 'stretch', position: 'relative' },
  offset: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    height: sizes.button,
    left: offset.button,
    position: 'absolute',
    right: -offset.button,
    top: offset.button,
  },
  button: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    height: sizes.button,
    justifyContent: 'center',
    left: spacing.none,
    paddingHorizontal: spacing.lg,
    position: 'absolute',
    right: spacing.none,
    top: spacing.none,
  },
  pressedOffset: {
    transform: [{ translateX: offset.button }, { translateY: offset.button }],
  },
  pressedBlack: { opacity: 0.65 },
});
