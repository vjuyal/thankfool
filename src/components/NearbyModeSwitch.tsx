import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, spacing } from '@/src/theme';

export type NearbyMode = 'water' | 'gives';

export function NearbyModeSwitch({
  mode,
  onChange,
}: {
  mode: NearbyMode;
  onChange: (mode: NearbyMode) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.track}>
      {(['water', 'gives'] as const).map((item) => {
        const selected = mode === item;
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            key={item}
            onPress={() => onChange(item)}
            style={({ pressed }) => [
              styles.segment,
              selected && styles.selected,
              pressed && styles.pressed,
            ]}
          >
            <AppText size="small">
              {item === 'water' ? 'Water' : 'Gives'}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    padding: spacing.xxs,
  },
  segment: {
    alignItems: 'center',
    borderColor: colors.transparent,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flex: 1,
    height: 40,
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: colors.yellow,
    borderColor: colors.black,
  },
  pressed: { opacity: 0.65 },
});
