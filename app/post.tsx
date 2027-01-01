import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Camera, Clock3, Droplet, Gift, Lock, Search, X } from 'lucide-react-native';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AppText,
  BottomBar,
  Button,
  Chip, CenteredState,
  EmptyState,
  LoadingState,
  LocationOffState,
  Screen,
  categoryIcons,
} from '@/src/components';
import { OwnedPostText } from '@/src/components/OwnedPostText';
import { SessionRequired } from '@/src/components/SessionRequired';
import { useAuth } from '@/src/lib/auth';
import { postFormCategories } from '@/src/lib/categories';
import { LocationOffError } from '@/src/lib/location';
import { getVerificationAccess } from '@/src/lib/onboarding';
import {
  MyPost,
  NOTE_LIMIT,
  PostExpiryHours,
  availableUntilChoices,
  createPost,
  getMyPosts,
  getPostingAccess,
  isDevPostingBypass,
} from '@/src/lib/posts';
import { Category, PostKind } from '@/src/lib/types';
import { OwnedWaterPoint, getMyWaterPoints } from '@/src/lib/water-points';
import { border, colors, radius, sizes, spacing, typography } from '@/src/theme';

const expiryChoices = [
  { hours: 6 as const, label: '6 hours' },
  { hours: 24 as const, label: '24 hours' },
  { hours: 72 as const, label: '3 days' },
];

export default function PostScreenRoute() {
  return (
    <SessionRequired>
      <PostScreenRouteContent />
    </SessionRequired>
  );
}

function PostScreenRouteContent() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const initialKind: PostKind = params.kind === 'need' ? 'need' : 'give';
  return <PostScreen initialKind={initialKind} key={initialKind} />;
}

function PostScreen({ initialKind }: { initialKind: PostKind }) {
  const { postingBlocked } = useAuth();
  const [verified, setVerified] = useState(false);
  const [posts, setPosts] = useState<MyPost[]>([]);
  const [waterPoints, setWaterPoints] = useState<OwnedWaterPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const noteRef = useRef<ComponentRef<typeof TextInput>>(null);
  const formRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [kind, setKind] = useState<PostKind>(initialKind);
  const [category, setCategory] = useState<Category>('food');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [expiryHours, setExpiryHours] = useState<PostExpiryHours>(24);
  const [availableUntil, setAvailableUntil] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const [locationOff, setLocationOff] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const access = await getVerificationAccess();
      if (access === 'guest') return;
      const devBypass = isDevPostingBypass;
      if (access !== 'verified' && !devBypass) {
        router.replace({
          pathname: access === 'pending' ? '/onboarding/pending' : '/onboarding/gate',
          params: { returnTo: `/post?kind=${initialKind}` },
        });
        return;
      }
      const [nextVerified, nextPosts, nextWaterPoints] = await Promise.all([
        getPostingAccess(),
        getMyPosts(),
        getMyWaterPoints(),
      ]);
      setVerified(nextVerified);
      setPosts(nextPosts);
      setWaterPoints(nextWaterPoints);
    } catch {
      setError('Could not load your posts. Try again.');
    } finally {
      setLoading(false);
    }
  }, [initialKind]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const choosePhotos = async () => {
    if (photos.length >= 3) return;
    setError(undefined);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError('Allow photo access to add a photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsMultipleSelection: true,
      mediaTypes: ['images'],
      quality: 0.8,
      selectionLimit: 3 - photos.length,
    });
    if (!result.canceled) {
      setPhotos((current) => [...current, ...result.assets].slice(0, 3));
    }
  };

  const submit = async () => {
    if (postingBlocked) return;
    if (!note.trim()) {
      setError('Add a short note before posting.');
      return;
    }

    setSubmitting(true);
    setError(undefined);
    setLocationOff(false);
    try {
      const postId = await createPost({
        kind,
        category,
        note,
        photos,
        expiryHours,
        availableUntil,
      });
      if (postId) router.push({ pathname: '/detail/[id]', params: { id: postId } });
    } catch (submitError) {
      if (submitError instanceof LocationOffError) setLocationOff(true);
      else setError('Could not publish this post. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Screen>
        <View style={styles.header}>
          <AppText size="display">Posts</AppText>
        </View>
        <LoadingState />
        <BottomBar active="posts" />
      </Screen>
    );
  }

  if (!isDevPostingBypass && !verified) {
    return (
      <Screen>
        <View style={styles.header}>
          <AppText size="display">Posts</AppText>
        </View>
        <EmptyState
          action="Finish selfie"
          detail="Finish your selfie to post."
          highlighted="locked."
          icon={Lock}
          onAction={() =>
            router.push({
              pathname: '/onboarding/gate',
              params: { returnTo: `/post?kind=${initialKind}` },
            })
          }
          title="Posting is"
        />
        <BottomBar active="posts" />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="display">Posts</AppText>
        <AppText tone="muted">Share a give or ask nearby.</AppText>
      </View>
      {locationOff ? (
        <LocationOffState onAction={() => setLocationOff(false)} />
      ) : (
        <ScrollView ref={formRef} style={{flex:1}}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.section}>
            <AppText size="small" tone="muted">
              KIND
            </AppText>
            <View style={styles.wrap}>
              <Chip
                icon={Gift}
                label="Give"
                onPress={() => setKind('give')}
                selected={kind === 'give'}
                strongSelected
              />
              <Chip
                icon={Search}
                label="Need"
                onPress={() => setKind('need')}
                selected={kind === 'need'}
                strongSelected
              />
            </View>
          </View>

          <View style={styles.section}>
            <AppText size="small" tone="muted">
              CATEGORY
            </AppText>
            <View style={styles.wrap}>
              {postFormCategories.map((item) => (
                <Chip
                  icon={categoryIcons[item]}
                  key={item}
                  label={item.charAt(0).toUpperCase() + item.slice(1)}
                  onPress={() => setCategory(item)}
                  selected={category === item}
                  strongSelected
                />
              ))}
            </View>
          </View>

          {kind === 'give' ? (
            <View style={styles.section}>
              <AppText size="small" tone="muted">
                GOOD UNTIL
              </AppText>
              <View style={styles.wrap}>
                {availableUntilChoices().map((choice) => (
                  <Chip
                    icon={Clock3}
                    key={choice.label}
                    label={choice.label}
                    onPress={() => setAvailableUntil(choice.value)}
                    selected={availableUntil === choice.value}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText size="small" tone="muted">
                SHORT NOTE
              </AppText>
              <AppText size="tiny" tone="muted">
                {NOTE_LIMIT - note.length} left
              </AppText>
            </View>
            <TextInput ref={noteRef} accessibilityLabel="Post note"
              maxLength={NOTE_LIMIT}
              multiline
              onChangeText={setNote}
              placeholder={kind === 'give' ? 'What are you giving?' : 'What do you need?'}
              placeholderTextColor={colors.muted}
              style={styles.noteInput}
              value={note}
            />
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <AppText size="small" tone="muted">
                PHOTOS · OPTIONAL
              </AppText>
              <AppText size="tiny" tone="muted">
                {photos.length} of 3
              </AppText>
            </View>
            <View style={styles.photos}>
              {photos.map((photo, index) => (
                <View key={`${photo.uri}-${index}`} style={styles.photoWrap}>
                  <Image accessibilityLabel={note.trim() || "Post photo "+(index+1)} source={{ uri: photo.uri }} style={styles.photo} />
                  <Pressable
                    accessibilityLabel={`Remove photo ${index + 1}`}
                    onPress={() =>
                      setPhotos((current) => current.filter((_, item) => item !== index))
                    }
                    style={styles.removePhoto}
                  >
                    <X
                      color={colors.black}
                      size={sizes.iconXs}
                      strokeWidth={border.width}
                    />
                  </Pressable>
                </View>
              ))}
              {photos.length < 3 ? (
                <Pressable
                  accessibilityLabel="Add photos"
                  onPress={() => void choosePhotos()}
                  style={({ pressed }) => [styles.addPhoto, pressed && styles.pressed]}
                >
                  <Camera
                    color={colors.muted}
                    size={sizes.iconMd}
                    strokeWidth={border.width}
                  />
                  <AppText size="tiny" tone="muted">
                    Photo
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.section}>
            <AppText size="small" tone="muted">
              EXPIRES
            </AppText>
            <View style={styles.wrap}>
              {expiryChoices.map((choice) => (
                <Chip
                  icon={Clock3}
                  key={choice.hours}
                  label={choice.label}
                  onPress={() => setExpiryHours(choice.hours)}
                  selected={expiryHours === choice.hours}
                  strongSelected
                />
              ))}
            </View>
          </View>

          {error ? (
            <AppText accessibilityRole="alert" size="small" style={styles.error}>
              {error}
            </AppText>
          ) : null}

          <Button
            disabled={postingBlocked || submitting || !note.trim()} disabledReason={postingBlocked?'Posting is restricted on this account.':!note.trim()?'Add a short note to post.':undefined}
            icon={Gift}
            label={submitting ? 'Publishing…' : `Post ${kind}`}
            onPress={() => void submit()}
          />

          <View style={styles.yourPosts}>
            <AppText size="heading">Your posts</AppText>
            {posts.length === 0 ? (
              <CenteredState compact title="No posts" highlighted="yet." detail="Write a short note to start sharing." action="Write a note" onAction={()=>{formRef.current?.scrollTo({y:0});noteRef.current?.focus();}} />
            ) : (
              posts.map((post) => <MyPostCard key={post.id} post={post} />)
            )}
          </View>

          <View style={styles.yourPosts}>
            <AppText size="heading">Your water points</AppText>
            {waterPoints.length === 0 ? (
              <CenteredState compact title="No water" highlighted="points." detail="Add a drinking spot to help neighbours nearby." action="Add a water point" onAction={()=>router.push("/water/new")} />
            ) : (
              waterPoints.map((point) => (
                <MyWaterPointCard key={point.id} point={point} />
              ))
            )}
          </View>
        </ScrollView>
      )}
      <BottomBar active="posts" />
    </Screen>
  );
}

function MyWaterPointCard({ point }: { point: OwnedWaterPoint }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/water/[id]', params: { id: point.id } })}
      style={({ pressed }) => [styles.postCard, pressed && styles.pressed]}
    >
      <View style={[styles.postThumb, styles.waterThumb]}>
        <Droplet
          color={colors.waterInk}
          fill={colors.waterSurface}
          size={sizes.iconLg}
          strokeWidth={border.width}
        />
      </View>
      <View style={styles.postCopy}>
        <AppText size="input">{point.name}</AppText>
        <AppText size="small" tone="muted">
          {point.kind === 'place' ? 'Place' : 'Gate'} · {point.waterTypes.join(', ')}
        </AppText>
      </View>
    </Pressable>
  );
}

function MyPostCard({ post }: { post: MyPost }) {
  const Icon = categoryIcons[post.category];
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/detail/[id]', params: { id: post.id } })}
      style={({ pressed }) => [styles.postCard, post.removedAt && styles.removed, pressed && styles.pressed]}
    >
      <View style={styles.postThumb}>
        {post.photoUrl ? (
          <Image accessibilityLabel={post.note} source={{ uri: post.photoUrl }} style={styles.postPhoto} />
        ) : (
          <Icon color={colors.black} size={sizes.iconLg} strokeWidth={border.width} />
        )}
      </View>
      <View style={styles.postCopy}>
        <OwnedPostText post={post} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  removed: { backgroundColor: colors.surfaceLow, opacity: 0.76 },
  header: { gap: spacing.xxs, paddingHorizontal: 20, paddingTop: 20 },
  content: {
    gap: spacing.lg,
    padding: 20,
    paddingBottom: spacing.lg,
  },
  section: { gap: spacing.xs },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  noteInput: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    color: colors.black,
    fontFamily: typography.family,
    fontSize: typography.input,
    minHeight: 96,
    padding: spacing.md,
    textAlignVertical: 'top',
  },
  photos: { flexDirection: 'row', gap: spacing.xs },
  photoWrap: {
    borderColor: colors.black,
    borderRadius: radius.md,
    borderWidth: border.strong,
    height: 92,
    overflow: 'hidden',
    position: 'relative',
    width: 92,
  },
  photo: { height: '100%', width: '100%' },
  removePhoto: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 24,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.xxs,
    top: spacing.xxs,
    width: 24,
  },
  addPhoto: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderStyle: 'dashed',
    borderWidth: border.strong,
    gap: spacing.xxs,
    height: 92,
    justifyContent: 'center',
    width: 92,
  },
  error: {
    backgroundColor: colors.errorContainer,
    borderRadius: radius.sm,
    padding: spacing.xs,
  },
  yourPosts: { gap: spacing.sm, paddingTop: spacing.sm },
  postCard: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  postThumb: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderRadius: radius.md,
    height: sizes.cardIcon,
    justifyContent: 'center',
    overflow: 'hidden',
    width: sizes.cardIcon,
  },
  postPhoto: { height: '100%', width: '100%' },
  postCopy: { flex: 1 },
  waterThumb: { backgroundColor: colors.waterSurface },
  pressed: { opacity: 0.65 },
});
