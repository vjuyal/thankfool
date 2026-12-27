import { LucideIcon, X } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

export function ConfirmSheet({
  action,
  cancelLabel,
  detail,
  destructive,
  icon,
  onClose,
  onConfirm,
  open,
  pending,
  title,
}: {
  action: string;
  cancelLabel?: string;
  detail: string;
  destructive?: boolean;
  icon: LucideIcon;
  onClose: () => void;
  onConfirm: () => void;
  open: boolean;
  pending?: boolean;
  title: string;
}) {
  const Icon = icon;
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={open}>
      <View style={styles.scrim}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.close}>
            <X color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          </Pressable>
          <View style={[styles.icon, destructive && styles.iconDestructive]}>
            <Icon color={destructive ? colors.error : colors.black} size={sizes.iconLg} strokeWidth={border.width} />
          </View>
          <AppText size="title" style={styles.center}>{title}</AppText>
          <AppText style={styles.center} tone="muted">{detail}</AppText>
          {destructive ? (
            <Pressable
              accessibilityRole="button"
              disabled={pending}
              onPress={onConfirm}
              style={({ pressed }) => [styles.destructive, pressed && styles.pressed, pending && styles.disabled]}
            >
              <AppText size="label" style={styles.destructiveText}>{pending ? 'Working…' : action}</AppText>
            </Pressable>
          ) : (
            <Button disabled={pending} icon={Icon} label={pending ? 'Working…' : action} onPress={onConfirm} />
          )}
          <Button disabled={pending} label={cancelLabel ?? (destructive ? 'Keep account' : 'Stay')} onPress={onClose} variant="white" />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(43,33,24,0.35)', flex: 1, justifyContent: 'flex-end' },
  sheet: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopColor: colors.black,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    gap: spacing.md,
    paddingBottom: spacing.xl,
    paddingHorizontal: 20,
    paddingTop: spacing.md,
  },
  handle: { backgroundColor: colors.outlineVariant, borderRadius: radius.pill, height: 4, width: 40 },
  close: { alignItems: 'center', height: 44, justifyContent: 'center', position: 'absolute', right: 12, top: 12, width: 44 },
  icon: { alignItems: 'center', backgroundColor: colors.softYellow, borderRadius: radius.pill, height: 64, justifyContent: 'center', marginTop: spacing.sm, width: 64 },
  iconDestructive: { backgroundColor: colors.errorContainer },
  center: { maxWidth: 310, textAlign: 'center' },
  destructive: { alignItems: 'center', borderColor: colors.error, borderRadius: radius.pill, borderWidth: border.strong, height: sizes.button, justifyContent: 'center', width: '100%' },
  destructiveText: { color: colors.error },
  pressed: { opacity: 0.65 },
  disabled: { opacity: 0.45 },
});
