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
import { border, colors, radius, spacing, typography } from '@/src/theme';

export function DevLocationPanel({ onChange }: { onChange: () => void }) {
  const fields = useSyncExternalStore(
    subscribeDevLocation,
    getDevLocationState,
    getDevLocationState,
  );
  const [error, setError] = useState<string>();

  if (!__DEV__ || process.env.EXPO_PUBLIC_DEV_LOGIN !== 'true') return null;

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
    onChange();
  };

  const applyPreset = (nextLat: number, nextLng: number) => {
    setError(undefined);
    setDevLocationOverride({ lat: nextLat, lng: nextLng });
    onChange();
  };

  const clear = () => {
    setError(undefined);
    setDevLocationOverride(undefined);
    onChange();
  };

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
  panel: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    gap: spacing.xs,
    marginHorizontal: 20,
    marginVertical: spacing.xs,
    padding: spacing.sm,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  link: { textDecorationLine: 'underline' },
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
});
