import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppText } from './AppText';

import {
  DEV_LOCATION_PRESETS,
  getDevLocationState,
  setDevLocationOverride,
  setDevLocationFields,
  subscribeDevLocation,
} from '@/src/lib/dev-location';
import { devToolsEnabled } from '@/src/lib/dev-tools';
import { border, colors, radius, spacing, typography } from '@/src/theme';

export function DevLocationPanel({ onChange }: { onChange: () => void }) {
  const fields = useSyncExternalStore(
    subscribeDevLocation,
    getDevLocationState,
    getDevLocationState,
  );
  const [expanded, setExpanded] = useState(
    () => !getDevLocationState().override,
  );
  const [error, setError] = useState<string>();

  if (!devToolsEnabled) return null;

  const apply = (nextLat: number, nextLng: number) => {
    if (
      !Number.isFinite(nextLat) ||
      !Number.isFinite(nextLng) ||
      nextLat < -90 ||
      nextLat > 90 ||
      nextLng < -180 ||
      nextLng > 180
    ) {
      setError('Enter a valid latitude and longitude.');
      return;
    }
    setError(undefined);
    setDevLocationOverride({ lat: nextLat, lng: nextLng });
    setExpanded(false);
    onChange();
  };

  const applyPreset = (nextLat: number, nextLng: number) => {
    setError(undefined);
    setDevLocationOverride({ lat: nextLat, lng: nextLng });
    setExpanded(false);
    onChange();
  };

  const clear = () => {
    setError(undefined);
    setDevLocationOverride(undefined);
    setExpanded(true);
    onChange();
  };

  if (!expanded && fields.override) {
    return (
      <Pressable
        accessibilityLabel="Open development location controls"
        onPress={() => setExpanded(true)}
        style={({ pressed }) => [styles.collapsed, pressed && styles.pressed]}
      >
        <AppText numberOfLines={1} size="tiny" style={styles.collapsedValue}>
          DEV LOCATION · {fields.lat}, {fields.lng}
        </AppText>
        <AppText size="tiny" style={styles.change}>
          Change
        </AppText>
      </Pressable>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.heading}>
        <AppText size="small">DEV LOCATION</AppText>
        <Pressable onPress={clear}>
          <AppText size="tiny" style={styles.link}>
            Use device
          </AppText>
        </Pressable>
      </View>
      <View style={styles.presets}>
        {DEV_LOCATION_PRESETS.map((preset) => (
          <Pressable
            key={preset.key}
            onPress={() => applyPreset(preset.location.lat, preset.location.lng)}
            style={styles.preset}
          >
            <AppText size="tiny">{preset.label}</AppText>
          </Pressable>
        ))}
      </View>
      <View style={styles.inputs}>
        <TextInput
          accessibilityLabel="Development latitude"
          onChangeText={(lat) => setDevLocationFields({ lat, lng: fields.lng })}
          placeholder="Latitude"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={fields.lat}
        />
        <TextInput
          accessibilityLabel="Development longitude"
          onChangeText={(lng) => setDevLocationFields({ lat: fields.lat, lng })}
          placeholder="Longitude"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={fields.lng}
        />
        <Pressable
          onPress={() => apply(Number(fields.lat), Number(fields.lng))}
          style={styles.apply}
        >
          <AppText size="tiny">Apply</AppText>
        </Pressable>
      </View>
      {error ? (
        <AppText size="tiny" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  collapsed: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    marginHorizontal: 20,
    marginTop: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
  },
  collapsedValue: { flex: 1 },
  change: { textDecorationLine: 'underline' },
  panel: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    gap: spacing.xs,
    marginHorizontal: 20,
    marginBottom: 0,
    marginTop: spacing.xs,
    padding: spacing.sm,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  // Expo's development overlay can occupy the top-right corner. Keep this
  // dev-only control clear of it without changing production layout.
  link: { marginRight: 48, textDecorationLine: 'underline' },
  presets: { flexDirection: 'row', gap: spacing.xs },
  preset: {
    backgroundColor: colors.softYellow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  inputs: { flexDirection: 'row', gap: spacing.xs },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.sm,
    borderWidth: border.width,
    color: colors.black,
    flex: 1,
    fontFamily: typography.monoFamily,
    fontSize: typography.tiny,
    minWidth: 0,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  apply: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  error: { color: colors.error },
  pressed: { opacity: 0.65 },
});
