import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Clock3,
  Flag,
  MapPin,
  MessageCircle,
  Share,
  Utensils,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Avatar, DecorativeMap, LoadingState } from '@/src/components';
import { getNearbyPost } from '@/src/lib/nearby';
import { placeholderImages } from '@/src/lib/placeholders';
import { NearbyPost } from '@/src/lib/types';
import { border, colors, layout, radius, sizes, spacing } from '@/src/theme';

export default function DetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [post, setPost] = useState<NearbyPost>();
  const [comingSoon, setComingSoon] = useState(false);

  useEffect(() => {
    void getNearbyPost(id).then(setPost);
  }, [id]);

  if (!post) return <LoadingState />;

  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        {/* PLACEHOLDER: replace with real photo */}
        <Image
          resizeMode="cover"
          source={placeholderImages[post.image]}
          style={styles.photo}
        />
        <View style={[styles.heroControls, { top: insets.top + spacing.sm }]}>
          <RoundControl
            accessibilityLabel="Go back"
            icon={ArrowLeft}
            onPress={() => router.back()}
          />
          <RoundControl
            accessibilityLabel="Report post"
            icon={Flag}
            onPress={() => undefined}
          />
        </View>
        <View style={styles.counter}>
          <AppText tone="inverse">1/{post.photoCount ?? 1}</AppText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.sheetContent} style={styles.sheet}>
        <View style={styles.chips}>
          <DetailChip
            icon={Utensils}
            label={post.category.charAt(0).toUpperCase() + post.category.slice(1)}
            selected
          />
          {post.timeLeft ? <DetailChip icon={Clock3} label={post.timeLeft} /> : null}
          {post.urgency ? <DetailChip inverted label={post.urgency} /> : null}
        </View>
        <AppText size="display">{post.title}</AppText>
        {post.description ? (
          <AppText style={styles.description}>{post.description}</AppText>
        ) : null}
        <View style={styles.divider} />
        <View style={styles.poster}>
          <Avatar firstName={post.firstName} verified />
          <View style={styles.posterCopy}>
            <AppText size="heading">{post.firstName}</AppText>
            <AppText size="small" tone="muted">
              {post.history} · {post.distanceBand.toLowerCase()}
            </AppText>
          </View>
          <View style={styles.distance}>
            <MapPin color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
            <AppText>{post.distance}</AppText>
          </View>
        </View>
        <View style={styles.mapCard}>
          <DecorativeMap />
          <View style={styles.approximateArea} />
          <View style={styles.mapCaption}>
            <AppText size="small">Approximate area. Exact spot shared in chat.</AppText>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.actionArea,
          { paddingBottom: Math.max(insets.bottom, spacing.sm) },
        ]}
      >
        {comingSoon ? (
          <AppText size="small" style={styles.comingSoon}>
            Coming soon
          </AppText>
        ) : null}
        <View style={styles.actions}>
          <Pressable
            onPress={() => setComingSoon(true)}
            style={({ pressed }) => [styles.message, pressed && styles.pressed]}
          >
            <MessageCircle
              color={colors.white}
              size={sizes.iconMd}
              strokeWidth={border.width}
            />
            <AppText tone="inverse">Message {post.firstName}</AppText>
          </Pressable>
          <Pressable
            accessibilityLabel="Share"
            onPress={() => setComingSoon(true)}
            style={({ pressed }) => [styles.share, pressed && styles.pressed]}
          >
            <Share color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function RoundControl({
  accessibilityLabel,
  icon: Icon,
  onPress,
}: {
  accessibilityLabel: string;
  icon: typeof ArrowLeft;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.roundControl, pressed && styles.pressed]}
    >
      <Icon color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
    </Pressable>
  );
}

function DetailChip({
  icon: Icon,
  inverted,
  label,
  selected,
}: {
  icon?: typeof Utensils;
  inverted?: boolean;
  label: string;
  selected?: boolean;
}) {
  return (
    <View
      style={[
        styles.chip,
        selected && styles.selectedChip,
        inverted && styles.invertedChip,
      ]}
    >
      {Icon ? (
        <Icon
          color={inverted ? colors.yellow : colors.black}
          size={sizes.iconSm}
          strokeWidth={border.width}
        />
      ) : null}
      <AppText size="small" tone={inverted ? 'yellow' : 'default'}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.white, flex: 1 },
  hero: { height: sizes.detailHero, position: 'relative' },
  photo: { height: layout.full, width: layout.full },
  heroControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    left: spacing.md,
    position: 'absolute',
    right: spacing.md,
  },
  roundControl: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.detailControl,
    justifyContent: 'center',
    width: sizes.detailControl,
  },
  counter: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    bottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    position: 'absolute',
    right: spacing.md,
  },
  sheet: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: border.width,
    flex: 1,
    marginTop: -spacing.lg,
  },
  sheetContent: { gap: spacing.md, padding: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  selectedChip: { backgroundColor: colors.yellow },
  invertedChip: { backgroundColor: colors.black },
  description: { color: colors.bodyMuted },
  divider: { backgroundColor: colors.black, height: border.width },
  poster: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  posterCopy: { flex: 1 },
  distance: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  mapCard: {
    borderColor: colors.black,
    borderRadius: radius.lg,
    borderWidth: border.width,
    height: sizes.detailMap,
    overflow: 'hidden',
    position: 'relative',
  },
  approximateArea: {
    backgroundColor: colors.softYellow,
    borderColor: colors.muted,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.iconHero,
    left: '44%',
    opacity: 0.8,
    position: 'absolute',
    top: spacing.md,
    width: sizes.iconHero,
  },
  mapCaption: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    bottom: spacing.xs,
    left: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    position: 'absolute',
  },
  actionArea: {
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderTopWidth: border.width,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  comingSoon: { marginBottom: spacing.xs, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  message: {
    alignItems: 'center',
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    height: sizes.button,
    justifyContent: 'center',
  },
  share: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.button,
    justifyContent: 'center',
    width: sizes.button,
  },
  pressed: { opacity: 0.65 },
});
