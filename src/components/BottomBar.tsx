import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { List, MapPin, MessageCircle, SquarePlus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { useAuth } from '@/src/lib/auth';
import { border, colors, layout, radius, sizes, spacing } from '@/src/theme';

type Tab = 'search' | 'posts' | 'chat' | 'profile';

const tabs = [
  { key: 'search', label: 'Nearby', icon: MapPin, route: '/search' },
  { key: 'posts', label: 'Posts', icon: List, route: '/post' },
  { key: 'create', label: 'Post', icon: SquarePlus, route: '/post' },
  { key: 'chat', label: 'Chats', icon: MessageCircle, route: '/chat' },
] as const;

export function BottomBar({ active }: { active: Tab }) {
  const { session } = useAuth();
  const initial = String(
    session?.user.user_metadata.first_name ?? session?.user.email ?? 'V',
  )
    .charAt(0)
    .toUpperCase();

  return (
    <View pointerEvents="box-none" style={styles.anchor}>
      <View pointerEvents="none" style={styles.fadeSoft} />
      <View pointerEvents="none" style={styles.fadeStrong} />
      <View style={styles.shell}>
        <BlurView
          intensity={sizes.bottomBarBlur}
          style={StyleSheet.absoluteFill}
          tint="light"
        />
        <View pointerEvents="none" style={styles.glassWash} />
        <View style={styles.tabs}>
          {tabs.map(({ key, label, icon: Icon, route }) => {
            const selected = key === active;
            return (
              <View key={key} style={styles.slot}>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => router.replace(route)}
                  style={({ pressed }) => [
                    styles.tab,
                    selected && styles.active,
                    pressed && styles.pressed,
                  ]}
                >
                  <Icon
                    color={colors.black}
                    fill={selected ? colors.black : colors.transparent}
                    size={sizes.tabIcon}
                    strokeWidth={border.width}
                  />
                  <AppText size="tab">{label}</AppText>
                </Pressable>
              </View>
            );
          })}
          <View style={styles.slot}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: active === 'profile' }}
              onPress={() => router.replace('/profile')}
              style={({ pressed }) => [
                styles.tab,
                active === 'profile' && styles.active,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.meAvatar}>
                <AppText size="tab">{initial}</AppText>
                <View style={styles.online} />
              </View>
              <AppText size="tab">Me</AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    bottom: layout.bottomBarSafeGap,
    left: spacing.none,
    position: 'absolute',
    right: spacing.none,
    zIndex: 10,
  },
  fadeSoft: {
    backgroundColor: colors.fadeSoft,
    bottom: sizes.bottomBarFloating + spacing.sm,
    height: spacing.md,
    left: spacing.none,
    position: 'absolute',
    right: spacing.none,
  },
  fadeStrong: {
    backgroundColor: colors.fadeStrong,
    bottom: sizes.bottomBarFloating,
    height: spacing.md,
    left: spacing.none,
    position: 'absolute',
    right: spacing.none,
  },
  shell: {
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.bottomBarFloating,
    marginHorizontal: layout.bottomBarMargin,
    overflow: 'hidden',
  },
  glassWash: {
    backgroundColor: colors.glass,
    bottom: spacing.none,
    left: spacing.none,
    position: 'absolute',
    right: spacing.none,
    top: spacing.none,
  },
  tabs: { flex: 1, flexDirection: 'row', padding: spacing.xxs },
  slot: { flex: 1, height: layout.full, paddingHorizontal: spacing.xxs },
  tab: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flex: 1,
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.softYellow },
  meAvatar: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.tabIcon,
    justifyContent: 'center',
    width: sizes.tabIcon,
  },
  online: {
    backgroundColor: colors.onlineGreen,
    borderColor: colors.white,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.iconXs,
    position: 'absolute',
    right: -spacing.xs,
    top: -spacing.xs,
    width: sizes.iconXs,
  },
  pressed: { opacity: 0.65 },
});
