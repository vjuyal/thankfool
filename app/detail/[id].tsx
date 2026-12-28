import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Clock3,
  Flag,
  type LucideIcon,
  MapPin,
  MessageCircle,
  Share,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  PageHeader,
  Screen,
  Avatar,
  Button,
  DecorativeMap,
  LoadingState,
  UrgencyBadge,
  categoryIcons,
} from '@/src/components';
import { useAuth } from '@/src/lib/auth';
import { getOrCreateChat } from '@/src/lib/chat';
import { formatDistance } from '@/src/lib/format';
import { RemovedPost, getNearbyPost } from '@/src/lib/nearby';
import { requireVerification } from '@/src/lib/onboarding';
import { removalMessage } from '@/src/lib/report-reasons';
import { getUserProfile } from '@/src/lib/safety';
import { NearbyPost } from '@/src/lib/types';
import { border, colors, layout, radius, sizes, spacing } from '@/src/theme';

export default function DetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const width = Platform.OS === 'web' ? Math.min(windowWidth, 430) : windowWidth;
  const [verifiedPoster, setVerifiedPoster] = useState<string>();
  const [post, setPost] = useState<NearbyPost>();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [comingSoon, setComingSoon] = useState(false);
  const [openingChat, setOpeningChat] = useState(false);
  const [chatError, setChatError] = useState<string>();
  const { session, postingBlocked } = useAuth();

  const [removed, setRemoved] = useState<RemovedPost>();
  const [unavailable, setUnavailable] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setUnavailable(false);
      setPost(undefined);
      setVerifiedPoster(undefined);
      setRemoved(undefined);
      void getNearbyPost(id)
        .then((result) => {
          if (!active) return;
          if (!result) setUnavailable(true);
          else if ('removed' in result) setRemoved(result);
          else {
            setPost(result);
            if (session?.user.id) {
              void getUserProfile(result.userId)
                .then((profile) => {
                  if (active && profile?.verified) setVerifiedPoster(profile.id);
                })
                .catch(() => undefined);
            }
          }
        })
        .catch(() => {
          if (active) setUnavailable(true);
        });
      return () => {
        active = false;
      };
    }, [id, session?.user.id]),
  );

  if (unavailable)
    return (
      <Screen>
        <PageHeader title="Post unavailable" />
      </Screen>
    );
  if (removed && session)
    return (
      <Screen>
        <PageHeader title="Your post" />
        <ScrollView contentContainerStyle={styles.readOnly}>
          {removed.photos.map((uri) => (
            <Image
              key={uri}
              source={{ uri }}
              style={styles.removedImage}
              resizeMode="contain"
            />
          ))}
          <AppText size="heading" style={styles.removedTitle}>
            {removed.note}
          </AppText>
          <AppText tone="muted">{removalMessage(removed.reason)}</AppText>
        </ScrollView>
      </Screen>
    );

  if (!post) return <LoadingState />;
  const distance = formatDistance(post.distanceM);
  const CategoryIcon = categoryIcons[post.category];
  const isOwnPost = post.userId === session?.user.id;
  const photoUrls = post.photoUrls?.length
    ? post.photoUrls
    : post.photoUrl
      ? [post.photoUrl]
      : [];

  const openChat = async () => {
    if (postingBlocked || isOwnPost) return;
    if (!(await requireVerification(`/detail/${post.id}`))) return;
    setOpeningChat(true);
    setChatError(undefined);
    try {
      const chatId = await getOrCreateChat(post.id);
      if (!chatId) return;
      router.push({ pathname: '/chat/[id]', params: { id: chatId } });
    } catch {
      setChatError('Could not open this chat. Try again.');
    } finally {
      setOpeningChat(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        {photoUrls.length > 0 ? (
          <ScrollView
            horizontal
            onMomentumScrollEnd={(event) =>
              setPhotoIndex(
                Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1)),
              )
            }
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={styles.photo}
          >
            {photoUrls.map((photoUrl) => (
              <Image
                key={photoUrl}
                resizeMode="cover"
                source={{ uri: photoUrl }}
                style={[styles.photo, { width }]}
              />
            ))}
          </ScrollView>
        ) : (
          <View style={[styles.photo, styles.photoFallback]}>
            <CategoryIcon color={colors.black} size={72} strokeWidth={border.width} />
          </View>
        )}
        <View style={[styles.heroControls, { top: insets.top + spacing.sm }]}>
          <RoundControl
            accessibilityLabel="Go back"
            icon={ArrowLeft}
            onPress={() => router.back()}
          />
          {!isOwnPost ? (
            <RoundControl
              accessibilityLabel="Report post"
              icon={Flag}
              onPress={() =>
                router.push({
                  pathname: '/report',
                  params: {
                    targetType: 'post',
                    targetId: post.id,
                    targetName: post.title,
                    targetOwnerId: post.userId,
                    ownerName: post.firstName,
                  },
                })
              }
            />
          ) : (
            <View />
          )}
        </View>
        <View style={styles.counter}>
          <AppText tone="inverse">
            {photoUrls.length > 0 ? photoIndex + 1 : 1}/{Math.max(photoUrls.length, 1)}
          </AppText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.sheetContent} style={styles.sheet}>
        <View style={styles.chips}>
          <DetailChip
            icon={CategoryIcon}
            label={post.category.charAt(0).toUpperCase() + post.category.slice(1)}
            selected
          />
          {post.timeLeft ? <DetailChip icon={Clock3} label={post.timeLeft} /> : null}
          {post.urgency ? <UrgencyBadge label={post.urgency} showIcon={false} /> : null}
          {post.status === 'reserved' ? <DetailChip label="Reserved" selected /> : null}
          {post.status === 'picked_up' ? <DetailChip label="Picked up" /> : null}
        </View>
        <View style={styles.titleBlock}>
          <AppText style={styles.detailTitle}>{post.title}</AppText>
          {post.description && post.description !== post.title ? (
            <AppText style={styles.description}>{post.description}</AppText>
          ) : null}
        </View>
        <View style={styles.divider} />
        <Pressable
          disabled={isOwnPost}
          onPress={() =>
            router.push({ pathname: '/neighbour/[id]', params: { id: post.userId } })
          }
          style={({ pressed }) => [styles.poster, pressed && styles.pressed]}
        >
          <Avatar
            firstName={post.firstName}
            verified={!!verifiedPoster && verifiedPoster === post.userId}
          />
          <View style={styles.posterCopy}>
            <AppText size="heading">{post.firstName}</AppText>
            <AppText size="small" tone="muted">
              {post.history}
            </AppText>
          </View>
          <View style={styles.distance}>
            <MapPin color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
            <AppText size="tiny">{distance}</AppText>
          </View>
        </Pressable>
        <View style={styles.mapSection}>
          <View style={styles.mapCard}>
            <DecorativeMap />
            <View style={styles.approximateArea} />
          </View>
          <View style={styles.mapCaption}>
            <MapPin
              color={colors.bodyMuted}
              size={sizes.iconXs}
              strokeWidth={border.width}
            />
            <AppText size="tiny" style={styles.mapCaptionText} tone="muted">
              Approximate area only. Exact locations never enter Thankfool.
            </AppText>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.actionArea,
          { paddingBottom: Math.max(insets.bottom, spacing.sm) },
        ]}
      >
        {chatError ? (
          <AppText size="small" style={styles.comingSoon}>
            {chatError}
          </AppText>
        ) : comingSoon ? (
          <AppText size="small" style={styles.comingSoon}>
            Coming soon
          </AppText>
        ) : null}
        <View style={styles.actions}>
          {!isOwnPost ? (
            <Button
              icon={MessageCircle}
              label={
                openingChat
                  ? 'Opening…'
                  : post.firstName === 'Name not added'
                    ? 'Message'
                    : `Message ${post.firstName}`
              }
              disabled={postingBlocked || openingChat}
              onPress={() => void openChat()}
              style={styles.messageButton}
            />
          ) : null}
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
  label,
  selected,
}: {
  icon?: LucideIcon;
  label: string;
  selected?: boolean;
}) {
  return (
    <View style={[styles.chip, selected && styles.selectedChip]}>
      {Icon ? (
        <Icon color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
      ) : null}
      <AppText size="small">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  readOnly: { padding: 20, gap: spacing.md },
  removedImage: { width: '100%', aspectRatio: 1.2, borderRadius: radius.lg },
  removedTitle: { color: colors.error, textDecorationLine: 'line-through' },
  screen: { backgroundColor: colors.surface, flex: 1 },
  hero: { height: sizes.detailHero, position: 'relative' },
  photo: { height: layout.full, width: layout.full },
  photoFallback: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    justifyContent: 'center',
  },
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
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.detailControl,
    justifyContent: 'center',
    width: sizes.detailControl,
  },
  counter: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    bottom: Platform.OS === 'web' ? spacing.lg + spacing.sm : spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    position: 'absolute',
    right: spacing.md,
  },
  sheet: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: border.strong,
    flex: 1,
    marginTop: -spacing.lg,
  },
  sheetContent: { gap: 20, paddingHorizontal: 20, paddingVertical: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  selectedChip: {
    backgroundColor: colors.softYellow,
    borderColor: colors.black,
    borderWidth: border.width,
  },
  titleBlock: { gap: spacing.xs },
  detailTitle: { fontSize: 26, lineHeight: 32 },
  description: { color: colors.bodyMuted },
  divider: { backgroundColor: colors.outlineVariant, height: border.width },
  poster: { alignItems: 'center', flexDirection: 'row', gap: spacing.sm },
  posterCopy: { flex: 1 },
  distance: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  mapCard: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    height: sizes.detailMap,
    overflow: 'hidden',
    position: 'relative',
  },
  mapSection: { gap: spacing.xs },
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
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.xs,
    paddingHorizontal: spacing.xxs,
  },
  mapCaptionText: { flex: 1 },
  actionArea: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderTopWidth: border.width,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  comingSoon: { marginBottom: spacing.xs, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  messageButton: { flex: 1 },
  share: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.button,
    justifyContent: 'center',
    width: sizes.button,
  },
  pressed: { opacity: 0.65 },
});
