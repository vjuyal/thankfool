import { router } from 'expo-router';
import { CircleUserRound, MapPin, MessageSquare, Plus, Rows3 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type Tab = 'search' | 'posts' | 'chat' | 'profile';

const tabs = [
  { key: 'search', label: 'Nearby', icon: MapPin, route: '/search' },
  { key: 'posts', label: 'Posts', icon: Rows3, route: '/post' },
  { key: 'chat', label: 'Chats', icon: MessageSquare, route: '/chat' },
  { key: 'profile', label: 'Me', icon: CircleUserRound, route: '/profile' },
] as const;

export function BottomBar({ active }: { active: Tab }) {
  return (
    <View style={styles.bar}>
      {tabs.slice(0, 2).map(({ key, ...tab }) => (
        <TabButton key={key} {...tab} active={active === key} />
      ))}
      <Pressable
        accessibilityLabel="Create a post"
        onPress={() => router.push('/post')}
        style={({ pressed }) => [styles.plus, pressed && styles.pressed]}
      >
        <Plus color={colors.black} size={sizes.iconLg} strokeWidth={border.width} />
      </Pressable>
      {tabs.slice(2).map(({ key, ...tab }) => (
        <TabButton key={key} {...tab} active={active === key} />
      ))}
    </View>
  );
}

function TabButton({
  active,
  icon: Icon,
  label,
  route,
}: {
  active: boolean;
  icon: (typeof tabs)[number]['icon'];
  label: string;
  route: (typeof tabs)[number]['route'];
}) {
  return (
    <View style={styles.tabSlot}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => router.replace(route)}
        style={({ pressed }) => [
          styles.tab,
          active && styles.active,
          pressed && styles.pressed,
        ]}
      >
        <Icon color={colors.black} size={sizes.tabIcon} strokeWidth={border.width} />
        <AppText size="tiny">{label}</AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderTopWidth: border.width,
    flexDirection: 'row',
    height: sizes.bottomBar,
    justifyContent: 'space-around',
    paddingHorizontal: spacing.xxs,
  },
  tab: {
    alignItems: 'center',
    borderColor: colors.transparent,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flex: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xxs,
  },
  tabSlot: { flex: 1, marginHorizontal: spacing.xxs },
  active: { backgroundColor: colors.yellow, borderColor: colors.black },
  plus: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.mapToggle,
    justifyContent: 'center',
    marginHorizontal: spacing.xs,
    width: sizes.mapToggle,
  },
  pressed: { opacity: 0.65 },
});
