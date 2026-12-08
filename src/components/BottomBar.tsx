import { router } from 'expo-router';
import { CircleUserRound, MapPin, MessageSquare, Plus, Rows3 } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type Tab = 'search' | 'posts' | 'chat' | 'profile';
const tabs = [
  { key: 'search', label: 'Nearby', icon: MapPin, route: '/search' },
  { key: 'posts', label: 'Posts', icon: Rows3, route: '/post' },
  { key: 'create', label: 'Post', icon: Plus, route: '/post' },
  { key: 'chat', label: 'Chats', icon: MessageSquare, route: '/chat' },
  { key: 'profile', label: 'Me', icon: CircleUserRound, route: '/profile' },
] as const;

export function BottomBar({ active }: { active: Tab }) {
  return (
    <View style={styles.shell}>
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
                size={sizes.tabIcon}
                strokeWidth={border.width}
              />
              <AppText size="tiny">{label}</AppText>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    alignItems: 'center',
    backgroundColor: colors.glass,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    height: sizes.bottomBarFloating,
    marginHorizontal: spacing.md,
    padding: spacing.xxs,
  },
  slot: { flex: 1, height: '100%', paddingHorizontal: spacing.xxs },
  tab: {
    alignItems: 'center',
    borderRadius: radius.pill,
    flex: 1,
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.softYellow },
  pressed: { opacity: 0.65 },
});
