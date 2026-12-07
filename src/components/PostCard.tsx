import { router } from 'expo-router';
import {
  CalendarDays,
  Droplets,
  LucideIcon,
  Shirt,
  Utensils,
  Users,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Card } from './Card';

import { NearbyPost } from '@/src/lib/types';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export const categoryIcons: Record<NearbyPost['category'], LucideIcon> = {
  food: Utensils,
  water: Droplets,
  clothes: Shirt,
  events: CalendarDays,
  company: Users,
};

export function PostCard({ post }: { post: NearbyPost }) {
  const Icon = categoryIcons[post.category];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/detail/[id]', params: { id: post.id } })}
    >
      {({ pressed }) => (
        <Card style={[styles.card, pressed ? styles.pressed : undefined]}>
          <View style={styles.iconBox}>
            <Icon color={colors.black} size={sizes.iconLg} strokeWidth={border.width} />
          </View>
          <View style={styles.copy}>
            <AppText>{post.title}</AppText>
            <AppText size="small" tone="muted">
              {post.firstName} · {post.distanceBand}
            </AppText>
          </View>
          <View style={[styles.kind, post.kind === 'give' && styles.give]}>
            <AppText size="tiny">{post.kind === 'give' ? 'GIVE' : 'NEED'}</AppText>
          </View>
        </Card>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  iconBox: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.md,
    borderWidth: border.width,
    height: sizes.cardIcon,
    justifyContent: 'center',
    width: sizes.cardIcon,
  },
  copy: { flex: 1 },
  kind: {
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  give: { backgroundColor: colors.yellow },
  pressed: { opacity: 0.65 },
});
