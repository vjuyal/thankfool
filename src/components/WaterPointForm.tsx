import { Clock3, Droplet, Home, MapPin, Store } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';
import { Chip } from './Chip';
import { WaterPointPickerMap } from './WaterPointPickerMapPlatform';

import { CoarsePosition } from '@/src/lib/location';
import { WaterType } from '@/src/lib/types';
import {
  WaterPointDraft,
  WaterPointKind,
  getWaterPointStartPosition,
  waterPointTypes,
} from '@/src/lib/water-points';
import { border, colors, radius, spacing, typography } from '@/src/theme';

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

type InitialWaterPoint = Partial<WaterPointDraft>;

export function WaterPointForm({
  initial,
  onSubmit,
  disabled,
  pending,
  submitLabel,
}: {
  initial?: InitialWaterPoint;
  onSubmit: (draft: WaterPointDraft) => void;
  disabled?: boolean;
  pending?: boolean;
  submitLabel: string;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<WaterPointKind>(initial?.kind ?? 'place');
  const [waterTypes, setWaterTypes] = useState<WaterType[]>(
    initial?.waterTypes ?? [],
  );
  const [alwaysOpen, setAlwaysOpen] = useState(
    initial?.kind === 'gate' || (!initial?.opensAt && !initial?.closesAt),
  );
  const [opensAt, setOpensAt] = useState(initial?.opensAt ?? '08:00');
  const [closesAt, setClosesAt] = useState(initial?.closesAt ?? '18:00');
  const [notes, setNotes] = useState<string[]>(() => [
    initial?.ownerNotes?.[0] ?? '',
    initial?.ownerNotes?.[1] ?? '',
    initial?.ownerNotes?.[2] ?? '',
  ]);
  const [position, setPosition] = useState<CoarsePosition | undefined>(
    initial?.position,
  );
  const [locationMessage, setLocationMessage] = useState(
    initial?.position ? undefined : 'Finding your location…',
  );
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (initial?.position) return;
    let active = true;
    void getWaterPointStartPosition()
      .then((nextPosition) => {
        if (!active) return;
        setPosition(nextPosition);
        setLocationMessage(undefined);
      })
      .catch((nextError: unknown) => {
        if (!active) return;
        setLocationMessage(
          nextError instanceof Error
            ? nextError.message
            : 'Your location could not be found. Move the map to place the pin manually.',
        );
      });
    return () => {
      active = false;
    };
  }, [initial?.position]);

  const toggleWaterType = (value: WaterType) => {
    setWaterTypes((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  };

  const updateNote = (index: number, value: string) => {
    setNotes((current) =>
      current.map((note, noteIndex) => (noteIndex === index ? value : note)),
    );
  };

  const submit = () => {
    const trimmedName = name.trim();
    const ownerNotes = notes.map((note) => note.trim()).filter(Boolean);
    if (!trimmedName) {
      setError('Add the name of the place.');
      return;
    }
    if (trimmedName.length > 100) {
      setError('Keep the place name under 100 characters.');
      return;
    }
    if (waterTypes.length === 0) {
      setError('Choose at least one water type.');
      return;
    }
    if (!position) {
      setError('Move the map to set the water point location.');
      return;
    }
    const usesHours = kind === 'place' && !alwaysOpen;
    if (usesHours && (!timePattern.test(opensAt) || !timePattern.test(closesAt))) {
      setError('Enter opening and closing times as 24-hour HH:MM.');
      return;
    }

    setError(undefined);
    onSubmit({
      name: trimmedName,
      kind,
      waterTypes,
      opensAt: usesHours ? opensAt : undefined,
      closesAt: usesHours ? closesAt : undefined,
      ownerNotes,
      position,
    });
  };

  return (
    <View style={styles.form}>
      <View style={styles.section}>
        <AppText size="small" tone="muted">
          NAME OF THE PLACE
        </AppText>
        <TextInput
          accessibilityLabel="Name of the place"
          maxLength={100}
          onChangeText={setName}
          placeholder="Community centre or front gate"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={name}
        />
      </View>

      <View style={styles.section}>
        <AppText size="small" tone="muted">
          KIND
        </AppText>
        <View style={styles.wrap}>
          <Chip
            icon={Store}
            label="Place"
            onPress={() => setKind('place')}
            selected={kind === 'place'}
            strongSelected
          />
          <Chip
            icon={Home}
            label="Gate"
            onPress={() => {
              setKind('gate');
              setAlwaysOpen(true);
            }}
            selected={kind === 'gate'}
            strongSelected
          />
        </View>
      </View>

      <View style={styles.section}>
        <AppText size="small" tone="muted">
          WATER TYPES
        </AppText>
        <View style={styles.wrap}>
          {waterPointTypes.map((type) => (
            <Chip
              icon={Droplet}
              key={type}
              label={type.charAt(0).toUpperCase() + type.slice(1)}
              onPress={() => toggleWaterType(type)}
              selected={waterTypes.includes(type)}
              strongSelected
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <AppText size="small" tone="muted">
          HOURS
        </AppText>
        <Chip
          icon={Clock3}
          label={kind === 'gate' ? 'No opening hours for a gate' : 'Always open'}
          onPress={() => {
            if (kind === 'place') setAlwaysOpen((current) => !current);
          }}
          selected={alwaysOpen}
          strongSelected
        />
        {kind === 'place' && !alwaysOpen ? (
          <View style={styles.timeRow}>
            <View style={styles.timeField}>
              <AppText size="tiny" tone="muted">
                OPENS
              </AppText>
              <TextInput
                accessibilityLabel="Opens at"
                autoCapitalize="none"
                maxLength={5}
                onChangeText={setOpensAt}
                placeholder="08:00"
                placeholderTextColor={colors.muted}
                style={styles.input}
                value={opensAt}
              />
            </View>
            <View style={styles.timeField}>
              <AppText size="tiny" tone="muted">
                CLOSES
              </AppText>
              <TextInput
                accessibilityLabel="Closes at"
                autoCapitalize="none"
                maxLength={5}
                onChangeText={setClosesAt}
                placeholder="18:00"
                placeholderTextColor={colors.muted}
                style={styles.input}
                value={closesAt}
              />
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <AppText size="small" tone="muted">
          NOTES · OPTIONAL
        </AppText>
        {notes.map((note, index) => (
          <TextInput
            accessibilityLabel={`Owner note ${index + 1}`}
            key={index}
            maxLength={100}
            onChangeText={(value) => updateNote(index, value)}
            placeholder={
              index === 0
                ? 'For example: use the side gate'
                : `Short note ${index + 1}`
            }
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={note}
          />
        ))}
      </View>

      <View style={styles.section}>
        <View style={styles.locationHeading}>
          <AppText size="small" tone="muted">
            LOCATION
          </AppText>
          {position ? (
            <AppText size="tiny" tone="muted">
              {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
            </AppText>
          ) : null}
        </View>
        <WaterPointPickerMap onChange={setPosition} position={position} />
        <View style={styles.mapHint}>
          <MapPin color={colors.waterInk} size={16} strokeWidth={border.width} />
          <AppText size="tiny" tone="muted">
            Move the map under the pin to correct the spot.
          </AppText>
        </View>
        {locationMessage ? (
          <AppText accessibilityRole="alert" size="tiny" style={styles.message}>
            {locationMessage}
          </AppText>
        ) : null}
      </View>

      {error ? (
        <AppText accessibilityRole="alert" size="small" style={styles.error}>
          {error}
        </AppText>
      ) : null}

      <Button
        disabled={disabled || pending}
        icon={Droplet}
        label={pending ? 'Saving…' : submitLabel}
        onPress={submit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  section: { gap: spacing.xs },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    color: colors.black,
    fontFamily: typography.family,
    fontSize: typography.input,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  timeRow: { flexDirection: 'row', gap: spacing.sm },
  timeField: { flex: 1, gap: spacing.xxs },
  locationHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  mapHint: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  message: {
    backgroundColor: colors.softYellow,
    borderRadius: radius.sm,
    padding: spacing.xs,
  },
  error: {
    backgroundColor: colors.errorContainer,
    borderRadius: radius.sm,
    padding: spacing.xs,
  },
});
