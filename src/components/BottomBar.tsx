import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { List, MapPin, MessageCircle, Plus, User } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { CreateMenu } from './CreateMenu';

import { useAuth } from '@/src/lib/auth';
import { signInRoute } from '@/src/lib/onboarding';
import { useWaterAvailability } from '@/src/lib/water-availability-context';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

type Tab = 'search' | 'posts' | 'chat' | 'profile';

const tabs = [
  { key: 'search', label: 'Nearby', icon: MapPin, route: '/search' },
  { key: 'posts', label: 'Posts', icon: List, route: '/post' },
  { key: 'chat', label: 'Chats', icon: MessageCircle, route: '/chat' },
] as const;

export function BottomBar({ active }: { active: Tab }) {
  const { loading, session } = useAuth();
  const { pendingCount } = useWaterAvailability();
  const [createOpen, setCreateOpen] = useState(false);
  const openTab = (route: (typeof tabs)[number]['route']) => {
    if (route !== '/search' && !loading && !session) {
      router.push(signInRoute(route));
      return;
    }
    router.replace(route);
  };
  return (
    <>
      <View pointerEvents="box-none" style={styles.anchor}>
        <View style={styles.shell}>
        <BlurView
          intensity={sizes.bottomBarBlur}
          style={StyleSheet.absoluteFill}
          tint="light"
        />
        <View pointerEvents="none" style={styles.glassWash} />
        <View style={styles.tabs}>
          {tabs.slice(0, 2).map(({ key, label, icon: Icon, route }) => {
            const selected = key === active;
            return (
              <View key={key} style={styles.slot}>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => openTab(route)}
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
              accessibilityLabel="Add something"
              accessibilityRole="button"
              onPress={() => setCreateOpen(true)}
              style={({ pressed }) => [styles.create, pressed && styles.pressed]}
            >
              <Plus color={colors.black} size={28} strokeWidth={3} />
            </Pressable>
          </View>
          {tabs.slice(2).map(({ key, label, icon: Icon, route }) => {
            const selected = key === active;
            return (
              <View key={key} style={styles.slot}>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => openTab(route)}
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
                  {key === 'chat' && pendingCount > 0 ? (
                    <View style={styles.unread}>
                      <AppText size="tab" style={styles.unreadText}>
                        {pendingCount > 9 ? '9+' : pendingCount}
                      </AppText>
                    </View>
                  ) : null}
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
              <User
                color={colors.black}
                fill={active === 'profile' ? colors.black : colors.transparent}
                size={sizes.tabIcon}
                strokeWidth={border.strong}
              />
              <AppText size="tab">Me</AppText>
            </Pressable>
          </View>
        </View>
      </View>
      </View>
      <CreateMenu onClose={() => setCreateOpen(false)} open={createOpen} />
    </>
  );
}

const styles = StyleSheet.create({
  anchor: {
    bottom: 16,
    left: spacing.none,
    position: 'absolute',
    right: spacing.none,
    zIndex: 10,
  },
  shell: {
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: sizes.bottomBarFloating,
    marginHorizontal: 16,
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
  tabs: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: spacing.xs,
    paddingVertical: 6,
  },
  slot: { flex: 1, height: '100%', paddingHorizontal: spacing.xxs },
  tab: {
    alignItems: 'center',
    backgroundColor: colors.transparent,
    borderRadius: radius.pill,
    flex: 1,
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.softYellow },
  create: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  unread: {
    alignItems: 'center',
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    height: 16,
    justifyContent: 'center',
    position: 'absolute',
    right: 6,
    top: 2,
    minWidth: 16,
  },
  unreadText: { color: colors.surface },
  pressed: { opacity: 0.65 },
});
