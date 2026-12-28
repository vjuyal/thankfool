import { router } from 'expo-router';
import {
  CalendarDays,
  Clock3,
  Droplets,
  Flag,
  LucideIcon,
  Shapes,
  Shirt,
  Utensils,
  Users,
} from 'lucide-react-native';
import { GestureResponderEvent, Image, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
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
  other: Shapes,
};

export function PostCard({ post }: { post: NearbyPost }) {
  const Icon = categoryIcons[post.category];
  const distance = post.distanceM == null ? undefined : formatDistance(post.distanceM);
  const open = () => router.push({ pathname: '/detail/[id]', params: { id: post.id } });
  const report = (event: GestureResponderEvent) => {
    event.stopPropagation();
    router.push({
      pathname: '/report',
      params: {
        targetType: 'post',
        targetId: post.id,
        targetName: post.title,
        targetOwnerId: post.userId,
        ownerName: post.firstName,
      },
    });
  };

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
              accessibilityLabel={post.title} source={{ uri: post.photoUrl }}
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
          <Pressable
            accessibilityLabel={`Report ${post.title}`}
            onPress={report}
            style={({ pressed }) => [styles.reportFeatured, pressed && styles.pressed]}
          >
            <Flag color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
          </Pressable>
        </View>
        <View style={styles.featuredCopy}>
          <View style={styles.copy}>
            <AppText size="heading">{post.title}</AppText>
            <AppText size="small" tone="muted">
              {post.firstName} · {post.detail}
            </AppText>
            <View style={styles.tags}>
              {distance ? (<View style={[styles.tag, styles.distance]}>
                <AppText size="tiny">{distance}</AppText>
              </View>) : null}
            </View>
          </View>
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
          <Image accessibilityLabel={post.title} source={{ uri: post.photoUrl }} style={styles.thumbnail} />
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
          {distance ? (<View style={[styles.tag, styles.distance]}>
            <AppText size="tiny">{distance}</AppText>
          </View>) : null}
        </View>
      </View>
      <Pressable
        accessibilityLabel={`Report ${post.title}`}
        onPress={report}
        style={({ pressed }) => [styles.reportRow, pressed && styles.pressed]}
      >
        <Flag color={colors.muted} size={sizes.iconSm} strokeWidth={border.width} />
      </Pressable>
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
  reportFeatured: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    bottom: spacing.sm,
    height: 40,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.sm,
    width: 40,
  },
  reportRow: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 40,
  },
  pressed: { opacity: 0.65 },
});
