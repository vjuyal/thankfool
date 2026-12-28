import { MapPin, X } from 'lucide-react-native';
import { Modal, ScrollView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import { Button } from './Button';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

export type LocationPermissionSheetMode = 'explainer' | 'denied';

export function LocationPermissionSheet({
  mode,
  onClose,
  onContinue,
  onOpenSettings,
  requesting = false,
}: {
  mode?: LocationPermissionSheetMode;
  onClose: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  requesting?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const denied = mode === 'denied';
  const browser = Platform.OS === 'web';

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={Boolean(mode)}
    >
      <View style={styles.modal}>
        <Pressable
          accessibilityLabel="Dismiss location message"
          onPress={onClose}
          style={styles.backdrop}
        />
        <ScrollView style={styles.frame}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}
        >
          <View style={styles.handle} />
          <View style={styles.heading}>
            <View style={styles.title}>
              <View style={styles.icon}>
                <MapPin
                  color={colors.black}
                  size={sizes.iconMd}
                  strokeWidth={border.width}
                />
              </View>
              <AppText style={{flexShrink:1}} size="heading">
                {denied ? 'Location needed' : "See what's near you"}
              </AppText>
            </View>
            <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.close}>
              <X color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
            </Pressable>
          </View>
          <AppText tone="muted">
            {denied
              ? browser
                ? 'Allow location in your browser’s site settings, then try again.'
                : 'The map needs location to show what is near you.'
              : 'We use your area to show what is near you. We only show an approximate area, never an exact spot, until two people agree to meet.'}
          </AppText>
          <Button
            disabled={requesting}
            label={
              denied ? browser ? 'Try again' : 'Open Settings' : requesting ? 'Checking location…' : 'Continue'
            }
            onPress={denied ? onOpenSettings : onContinue}
          />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    backgroundColor: 'rgba(43, 33, 24, 0.20)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  frame:{flexGrow:0,maxHeight:"95%", width:"100%",alignSelf:"center",maxWidth:430},
  sheet: {
    ...(Platform.OS === 'web' ? { width: '100%' as const, maxWidth: 430, alignSelf: 'center' as const } : {}),
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    gap: spacing.md,
    paddingHorizontal: 20,
    paddingTop: spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: colors.outlineVariant,
    borderRadius: radius.pill,
    height: 4,
    width: 44,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  title: {flex:1, alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderRadius: radius.pill,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  close: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
});
