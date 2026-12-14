import { router } from 'expo-router';
import {
  CalendarDays,
  Clock3,
  Droplets,
  LucideIcon,
  Shirt,
  Utensils,
  Users,
} from 'lucide-react-native';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { UrgencyBadge } from './UrgencyBadge';

import { formatDistance } from '@/src/lib/format';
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
  const distance = formatDistance(post.distanceM);
  const open = () => router.push({ pathname: '/detail/[id]', params: { id: post.id } });

  if (post.featured) {
    return (
      <Pressable
        onPress={open}
        style={({ pressed }) => [styles.featured, pressed && styles.pressed]}
      >
        <View style={styles.featuredImageWrap}>
          {post.photoUrl ? (
            <Image
              resizeMode="cover"
              source={{ uri: post.photoUrl }}
              style={styles.featuredImage}
            />
          ) : (
            <View style={styles.featuredFallback}>
              <Icon color={colors.black} size={64} strokeWidth={border.width} />
            </View>
          )}
          {post.urgency ? (
            <UrgencyBadge icon={Icon} label={post.urgency} style={styles.urgency} />
          ) : null}
          {post.timeLeft ? (
            <View style={styles.time}>
              <Clock3
                color={colors.black}
                size={sizes.iconXs}
                strokeWidth={border.width}
              />
              <AppText size="small">{post.timeLeft}</AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.featuredCopy}>
          <View style={styles.copy}>
            <AppText size="heading">{post.title}</AppText>
            <AppText size="small" tone="muted">
              {post.firstName} · {post.detail}
            </AppText>
            <View style={styles.tags}>
              <View style={[styles.tag, styles.distance]}>
                <AppText size="tiny">{distance}</AppText>
              </View>
            </View>
          </View>
          <Avatar size="small" verified />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.thumbnailWrap}>
        {post.photoUrl ? (
          <Image source={{ uri: post.photoUrl }} style={styles.thumbnail} />
        ) : (
          <Icon color={colors.black} size={sizes.iconLg} strokeWidth={border.width} />
        )}
      </View>
      <View style={styles.copy}>
        <AppText size="input">{post.title}</AppText>
        <AppText tone="muted">
          {post.firstName} · {post.detail}
        </AppText>
        <View style={styles.tags}>
          <View style={styles.tag}>
            <Icon color={colors.black} size={sizes.iconXs} strokeWidth={border.width} />
            <AppText size="tiny">
              {post.kind === 'need'
                ? 'Need'
                : post.category.charAt(0).toUpperCase() + post.category.slice(1)}
            </AppText>
          </View>
          <View style={[styles.tag, styles.distance]}>
            <AppText size="tiny">{distance}</AppText>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  featured: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    overflow: 'hidden',
  },
  featuredImageWrap: { height: sizes.featuredImage, position: 'relative' },
  featuredImage: { height: '100%', width: '100%' },
  featuredFallback: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    height: '100%',
    justifyContent: 'center',
    width: '100%',
  },
  urgency: {
    left: spacing.sm,
    position: 'absolute',
    top: spacing.sm,
  },
  time: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    position: 'absolute',
    right: spacing.sm,
    top: spacing.sm,
  },
  featuredCopy: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
  },
  row: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  thumbnailWrap: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    height: sizes.rowThumbnail,
    justifyContent: 'center',
    overflow: 'hidden',
    width: sizes.rowThumbnail,
  },
  thumbnail: { height: '100%', width: '100%' },
  copy: { flex: 1 },
  tags: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs },
  tag: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  distance: {
    backgroundColor: colors.softYellow,
    borderColor: colors.black,
  },
  pressed: { opacity: 0.65 },
});
