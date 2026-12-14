import { Droplets, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';

import { WaterPoint, WaterType } from '@/src/lib/types';
import { formatWaterHours } from '@/src/lib/water';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

const waterLabels: Record<WaterType, string> = {
  bottled: 'Bottled',
  filtered: 'Filtered',
  tap: 'Tap',
};
const howOptions = ['Refill my bottle', 'Take a bottle'] as const;

export function WaterPointSheet({
  onClose,
  point,
}: {
  onClose: () => void;
  point?: WaterPoint;
}) {
  const insets = useSafeAreaInsets();
  const [waterType, setWaterType] = useState<WaterType>();
  const [how, setHow] = useState<(typeof howOptions)[number]>('Refill my bottle');

  const selectedWaterType =
    point && waterType && point.waterTypes.includes(waterType)
      ? waterType
      : point?.waterTypes[0];

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={Boolean(point)}
    >
      <View style={styles.modal}>
        <Pressable accessibilityLabel="Close water point" onPress={onClose} style={styles.backdrop} />
        {point ? (
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
            <View style={styles.handle} />
            <ScrollView contentContainerStyle={styles.content}>
              <View style={styles.heading}>
                <View style={styles.headingCopy}>
                  <AppText size="title">{point.name}</AppText>
                  <AppText tone="muted">{formatWaterHours(point)}</AppText>
                </View>
                <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.close}>
                  <X color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
                </Pressable>
              </View>

              <View style={styles.section}>
                <AppText size="small" tone="muted">WATER</AppText>
                <View style={styles.chips}>
                  {point.waterTypes.map((type) => (
                    <WaterChoice
                      key={type}
                      label={waterLabels[type]}
                      onPress={() => setWaterType(type)}
                      selected={selectedWaterType === type}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.section}>
                <AppText size="small" tone="muted">HOW</AppText>
                <View style={styles.chips}>
                  {howOptions.map((option) => (
                    <WaterChoice
                      key={option}
                      label={option}
                      onPress={() => setHow(option)}
                      selected={how === option}
                    />
                  ))}
                </View>
              </View>

              <View style={styles.section}>
                <AppText size="small" tone="muted">FROM THE OWNER</AppText>
                <View style={styles.notes}>
                  {point.ownerNotes.map((note) => (
                    <View key={note} style={styles.note}>
                      <AppText>•</AppText>
                      <AppText style={styles.noteCopy}>{note}</AppText>
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

function WaterChoice({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        selected && styles.choiceSelected,
        pressed && styles.pressed,
      ]}
    >
      <Droplets
        color={selected ? colors.waterInk : colors.muted}
        size={sizes.iconXs}
        strokeWidth={border.width}
      />
      <AppText size="small" tone={selected ? 'default' : 'muted'}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    backgroundColor: colors.black,
    bottom: 0,
    left: 0,
    opacity: 0.28,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  sheet: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    maxHeight: '76%',
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: colors.outlineVariant,
    borderRadius: radius.pill,
    height: 4,
    marginTop: spacing.xs,
    width: 40,
  },
  content: { gap: spacing.lg, padding: 20 },
  heading: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm },
  headingCopy: { flex: 1, gap: spacing.xxs },
  close: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  section: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  choice: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
  },
  choiceSelected: {
    backgroundColor: colors.waterSurface,
    borderColor: colors.black,
  },
  notes: {
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    gap: spacing.xs,
    padding: spacing.md,
  },
  note: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.xs },
  noteCopy: { flex: 1 },
  pressed: { opacity: 0.65 },
});
