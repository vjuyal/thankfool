import { router } from 'expo-router';
import { Droplet, Gift, Search, X } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { useAuth } from '@/src/lib/auth';
import { requireVerification } from '@/src/lib/onboarding';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

const choices = [
  {
    detail: 'Share something with a neighbour.',
    icon: Gift,
    label: 'Give something',
    route: { pathname: '/post' as const, params: { kind: 'give' } },
  },
  {
    detail: 'Ask the neighbourhood for something.',
    icon: Search,
    label: 'Ask for something',
    route: { pathname: '/post' as const, params: { kind: 'need' } },
  },
  {
    detail: 'Put a drinking-water spot on the map.',
    icon: Droplet,
    label: 'Add a water point',
    route: { pathname: '/water/new' as const },
  },
] as const;

export function CreateMenu({ onClose, open }: { onClose: () => void; open: boolean }) {
  const { postingBlocked } = useAuth();
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible={open}>
      <View style={styles.scrim}>
        <Pressable
          accessibilityLabel="Close create menu"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.heading}>
            <AppText size="heading">Add something</AppText>
            <Pressable
              accessibilityLabel="Close create menu"
              onPress={onClose}
              style={styles.close}
            >
              <X color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
            </Pressable>
          </View>
          {choices.map(({ detail, icon: Icon, label, route }) => (
            <Pressable
              accessibilityRole="button"
              key={label}
              disabled={postingBlocked}
              onPress={() => {
                onClose();
                void requireVerification(
                  route.pathname === '/post'
                    ? `/post?kind=${route.params.kind}`
                    : '/water/new',
                ).then((allowed) => {
                  if (allowed) router.push(route);
                });
              }}
              style={({ pressed }) => [styles.choice, (pressed || postingBlocked) && styles.pressed]}
            >
              <View style={styles.icon}>
                <Icon
                  color={colors.black}
                  size={sizes.iconMd}
                  strokeWidth={border.width}
                />
              </View>
              <View style={styles.copy}>
                <AppText size="input">{label}</AppText>
                <AppText size="small" tone="muted">
                  {detail}
                </AppText>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    backgroundColor: 'rgba(43,33,24,0.35)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopColor: colors.black,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    gap: spacing.sm,
    paddingBottom: spacing.xl,
    paddingHorizontal: 20,
    paddingTop: spacing.sm,
  },
  handle: {
    alignSelf: 'center',
    backgroundColor: colors.outlineVariant,
    borderRadius: radius.pill,
    height: 4,
    width: 40,
  },
  heading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  close: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  choice: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 72,
    padding: spacing.sm,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderRadius: radius.md,
    height: sizes.cardIcon,
    justifyContent: 'center',
    width: sizes.cardIcon,
  },
  copy: { flex: 1 },
  pressed: { opacity: 0.65 },
});
