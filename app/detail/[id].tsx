import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Clock3,
  Flag,
  type LucideIcon,
  MapPin,
  MessageCircle, PackageCheck, Pencil, Trash2,
  Share,
} from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  Image,
  Pressable, TextInput,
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
  CenteredState,
  ErrorState,
  UrgencyBadge,
  categoryIcons,
} from '@/src/components';
import {ConfirmSheet} from '@/src/components/ConfirmSheet';
import { NOTE_LIMIT, renewOwnPost, updateOwnPost } from '@/src/lib/posts';
import { useAuth } from '@/src/lib/auth';
import { confirmPickup, getOrCreateChat, getReservedChat } from '@/src/lib/chat';
import { formatDistance, formatHoldUntil } from '@/src/lib/format';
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
  // The app column stays phone-width on web, so the detail page is always one
  // column. A side-by-side layout belongs to a real desktop layout, not here.
  const width = Platform.OS === 'web' ? Math.min(windowWidth, 430) : windowWidth;
  const [verifiedPoster, setVerifiedPoster] = useState<string>();
  const [post, setPost] = useState<NearbyPost>();
  const [photoFailed,setPhotoFailed] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [editing,setEditing]=useState(false);
  const [draft,setDraft]=useState('');
  const [removing,setRemoving]=useState(false);
  const [lettingGo,setLettingGo]=useState(false);
  const [renewBusy,setRenewBusy]=useState(false);
  const [renewed,setRenewed]=useState(false);
  const [saving,setSaving]=useState(false);

  const [openingChat, setOpeningChat] = useState(false);
  const [chatError, setChatError] = useState<string>();
  const { session, loading: restoring, postingBlocked } = useAuth();

  const [removed, setRemoved] = useState<RemovedPost>();
  // Reading the clock during render makes the expiry check unstable; a reload
  // on focus keeps it honest without calling Date.now() in the render path.
  const [now, setNow] = useState(() => Date.now());
  const [noteOffset,setNoteOffset] = useState(0);
  const detailsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [retry, setRetry] = useState(0);
  const [unavailable, setUnavailable] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (restoring || !id) return;
      let active = true;
      setUnavailable(false);setPhotoFailed(false);setEditing(false);setRemoving(false);setLettingGo(false);setRenewed(false);setSaving(false);setOpeningChat(false);setChatError(undefined);setPhotoIndex(0);
      setPost(undefined);
      setVerifiedPoster(undefined);
      setRemoved(undefined);
      setNow(Date.now());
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
    }, [id, session?.user.id, restoring, retry]),
  );

  const [reserved, setReserved] = useState<{ chatId: string; claimerFirstName: string }>();
  const [confirmingPickup, setConfirmingPickup] = useState(false);
  const [confirmingBusy, setConfirmingBusy] = useState(false);
  const reservedPostId =
    post?.userId === session?.user.id && post?.status === 'reserved' ? post?.id : undefined;

  useEffect(() => {
    if (!reservedPostId) return;
    let active = true;
    void getReservedChat(reservedPostId).then(
      (value) => { if (active && value) setReserved(value); },
      () => {},
    );
    return () => { active = false; };
  }, [reservedPostId]);

  if (unavailable)
    return (
      <Screen>
        <PageHeader title="Post" />
        <ErrorState title="Post" highlighted="unavailable." detail="We couldn’t load this post from the shared link." onAction={() => setRetry(n => n + 1)} />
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
              accessibilityLabel={removed.note} source={{ uri }}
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
  const goneByTime = post.availableUntil ? Date.parse(post.availableUntil) <= now : false;
  const expired = post.status === 'expired' || goneByTime || (post.status === 'open' && Date.parse(post.expiresAt) <= now);
  if (expired && post.userId !== session?.user.id) return <Screen>
    <PageHeader title="Post" />
    <CenteredState icon={Clock3} title="Post" highlighted="expired." detail="The time to respond to this post has passed." action="Browse nearby" onAction={() => router.replace('/search')} />
  </Screen>
  const distance = post.distanceM == null ? undefined : formatDistance(post.distanceM);
  const CategoryIcon = categoryIcons[post.category];
  const isOwnPost = post.userId === session?.user.id;
  const photoUrls = photoFailed?[]:post.photoUrls?.length
    ? post.photoUrls
    : post.photoUrl
      ? [post.photoUrl]
      : [];

  const pickedUp = post.status === 'picked_up';
  // The hold line is the only place a deadline is ever shown.
  const holdLine = post.reservedUntil
    ? post.reservedFirstName
      ? `Reserved for ${post.reservedFirstName}, until ${formatHoldUntil(post.reservedUntil)}.`
      : `Reserved until ${formatHoldUntil(post.reservedUntil)}.`
    : undefined;
  const remainingMs = Date.parse(post.expiresAt) - now;
  const windowMs = Date.parse(post.expiresAt) - Date.parse(post.createdAt);
  const showRenewal =
    isOwnPost && post.status === 'open' && !expired && !renewed &&
    remainingMs > 0 && remainingMs < 6 * 60 * 60 * 1000 && remainingMs < windowMs / 4;
  const canManage = isOwnPost && post.status === 'open' && !expired;
  const changePost = async (remove: boolean) => {
    if (!canManage || saving || (!remove && !draft.trim())) return;
    setSaving(true);
    setChatError(undefined);
    try {
      await updateOwnPost(post.id, remove ? null : draft.trim());
      setEditing(false);
      if (remove) router.replace('/profile');
      else setRetry(value=>value+1);
    } catch {
      setChatError('Couldn’t update your post. Check that it is still open and try again.');
    } finally { setRemoving(false); setSaving(false); }
  };

  const finishPickup = async () => {
    if (!reserved || confirmingBusy) return;
    setConfirmingBusy(true);
    setChatError(undefined);
    try {
      await confirmPickup(reserved.chatId);
      setConfirmingPickup(false);
      setRetry(value => value + 1);
    } catch {
      setChatError('Couldn’t confirm the pickup. Try again.');
    } finally {
      setConfirmingBusy(false);
    }
  };

  const keepLive = async () => {
    if (renewBusy) return;
    setRenewBusy(true);
    setChatError(undefined);
    try {
      await renewOwnPost(post.id);
      setRenewed(true);
      setRetry(value => value + 1);
    } catch {
      setChatError('Could not keep this post live. Try again.');
    } finally { setRenewBusy(false); }
  };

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
            {photoUrls.map((photoUrl,index) => (
              <Image
                key={photoUrl} onError={()=>setPhotoFailed(true)}
                resizeMode="cover"
                accessibilityLabel={photoUrls.length>1?post.title+", photo "+(index+1)+" of "+photoUrls.length:post.title} source={{ uri: photoUrl }}
                style={[styles.photo, { width }]}
              />
            ))}
          </ScrollView>
        ) : (
          <View style={[styles.photo, styles.photoFallback]}>
            <CenteredState compact icon={CategoryIcon} title="No" highlighted="photo." detail="The poster shared a description only." action="Read post" onAction={() => detailsRef.current?.scrollTo({y:noteOffset,animated:true})} />
          </View>
        )}
        <View style={[styles.heroControls, { top: insets.top + spacing.sm }]}>
          <RoundControl
            accessibilityLabel="Go back"
            icon={ArrowLeft}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/search')}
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
        {photoUrls.length > 1 ? <View style={styles.counter}>
          <AppText tone="inverse">
            {photoUrls.length > 0 ? photoIndex + 1 : 1}/{Math.max(photoUrls.length, 1)}
          </AppText>
        </View> : null}
      </View>

      <View style={{flex:1}}><ScrollView showsVerticalScrollIndicator={false} ref={detailsRef} contentContainerStyle={styles.sheetContent} style={styles.sheet}>
        {renewed ? (
          <AppText size="small" tone="muted">Live for another day.</AppText>
        ) : showRenewal ? (
          <View style={styles.renewal}>
            <AppText size="title">Still available?</AppText>
            <AppText size="small" tone="muted">
              Your post is about to end. Keep it live or wrap it up.
            </AppText>
            <Button
              disabled={renewBusy || postingBlocked}
              icon={Clock3}
              label={renewBusy ? 'Keeping it live…' : 'Yes, add 24 h'}
              onPress={() => void keepLive()}
            />
            <Button
              disabled={renewBusy}
              label="No, it's gone"
              onPress={() => setLettingGo(true)}
              variant="white"
            />
          </View>
        ) : null}
        <View style={styles.chips}>
          <DetailChip
            icon={CategoryIcon}
            label={post.category.charAt(0).toUpperCase() + post.category.slice(1)}
            selected
          />
          {post.timeLeft ? <DetailChip icon={Clock3} label={post.timeLeft} /> : null}
          {post.urgency ? <UrgencyBadge label={post.urgency} showIcon={false} /> : null}
          {expired?<DetailChip label="Expired" />:null}
          {pickedUp ? <DetailChip label="Picked up" /> : null}
        </View>
        <View onLayout={event=>setNoteOffset(event.nativeEvent.layout.y)} style={styles.titleBlock}>
          {editing ? <TextInput accessibilityLabel="Post note" autoFocus multiline maxLength={Math.max(NOTE_LIMIT,post.title.length)} value={draft} onChangeText={setDraft} style={styles.editNote}/> : <AppText style={styles.detailTitle}>{post.title}</AppText>}
          {post.description && post.description !== post.title ? (
            <AppText style={styles.description}>{post.description}</AppText>
          ) : null}
        </View>
        {holdLine ? (
          <AppText size="small" style={styles.holdLine}>
            {holdLine}
          </AppText>
        ) : null}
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
          {distance ? (<View style={styles.distance}>
            <MapPin color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
            <AppText size="tiny">{distance}</AppText>
          </View>) : null}
        </Pressable>
        {distance ? (<View style={styles.mapSection}>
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
        </View>) : null}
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
        ) : null}
        <View style={styles.actions}>
          {canManage ? <>
          <Button style={styles.messageButton} disabled={saving || postingBlocked || (editing && !draft.trim())} disabledReason={postingBlocked?"Posting is restricted on this account.":editing && !draft.trim() ? 'Enter a note to save.' : undefined} icon={Pencil} label={saving?'Saving…':editing?'Save':'Edit'} onPress={()=>{if(editing) void changePost(false);else {setDraft(post.title);setEditing(true);detailsRef.current?.scrollTo({y:0});}}}/>
          <Button style={styles.messageButton} variant="white" disabled={saving} label={editing?'Cancel':'Remove'} onPress={()=>editing?setEditing(false):setRemoving(true)}/>
          </> : isOwnPost && post.status === 'reserved' && reserved ? (
            <Button
              disabled={confirmingBusy || postingBlocked}
              icon={PackageCheck}
              label={confirmingBusy ? 'Confirming…' : 'Confirm pickup'}
              onPress={() => setConfirmingPickup(true)}
              style={styles.messageButton}
            />
          ) : !isOwnPost ? (
            <Button
              variant={pickedUp ? 'white' : 'yellow'} icon={MessageCircle}
              label={
                openingChat
                  ? 'Opening…'
                  : pickedUp ? 'Message anyway' : post.kind === 'need' ? 'Offer to help' : post.firstName === 'Name not added'
                    ? 'Message'
                    : `Message ${post.firstName}`
              }
              disabled={postingBlocked || openingChat} disabledReason={postingBlocked?"Messaging is restricted on this account.":undefined}
              onPress={() => void openChat()}
              style={styles.messageButton}
            />
          ) : null}
          {!isOwnPost && <Pressable
            accessibilityLabel="Share"
            onPress={()=>setChatError("Coming soon")}
            style={({ pressed }) => [styles.share, pressed && styles.pressed]}
          >
            <Share color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          </Pressable>}
        </View>
      </View>
      </View><ConfirmSheet
        action="It's gone"
        cancelLabel="Keep it"
        detail="It disappears from Nearby. The chat stays."
        destructive
        icon={Trash2}
        onClose={() => setLettingGo(false)}
        onConfirm={() => { setLettingGo(false); void changePost(true); }}
        open={lettingGo}
        pending={saving}
        title="Let it go?"
      /><ConfirmSheet
        action="Confirm"
        cancelLabel="Not now"
        detail={post.kind === 'need'
          ? 'This closes the request and opens the thank-you.'
          : 'This closes the give and opens the thank-you.'}
        icon={PackageCheck}
        onClose={() => setConfirmingPickup(false)}
        onConfirm={() => void finishPickup()}
        open={confirmingPickup}
        pending={confirmingBusy}
        title={post.kind === 'need'
          ? `Did ${reserved?.claimerFirstName ?? 'they'} help?`
          : `Did ${reserved?.claimerFirstName ?? 'they'} pick it up?`}
      /><ConfirmSheet destructive open={removing} icon={Trash2} title="Remove this post?" detail="This post will expire immediately and disappear from Nearby." action="Remove post" cancelLabel="Cancel" pending={saving} onClose={()=>setRemoving(false)} onConfirm={()=>void changePost(true)}/>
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
  editNote:{ minHeight:90,padding:spacing.sm, borderWidth:border.width,borderRadius:radius.md,borderColor:colors.black,color:colors.black,fontSize:18 },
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
  holdLine: { color: colors.bodyMuted },
  renewal: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    gap: spacing.xs,
    padding: spacing.md,
  },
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
