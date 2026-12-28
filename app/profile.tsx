import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Settings, Shapes, ShieldCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  Avatar,
  BottomBar,
  CenteredState, ErrorState,
  DevAccountSwitcher,
  LoadingState,
  Screen,
  categoryIcons,
} from '@/src/components';
import { OwnedPostText } from '@/src/components/OwnedPostText';
import { isCurrentUserAdmin } from '@/src/lib/admin';
import { useAuth } from '@/src/lib/auth';
import { signInRoute } from '@/src/lib/onboarding';
import { MyPost, getMyPosts } from '@/src/lib/posts';
import { UserProfile, getMyProfile } from '@/src/lib/safety';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export default function ProfileScreen() {
  const { session, loading } = useAuth();
  if (loading) return <LoadingState />;
  if (session) return <MemberProfile key={session.user.id} userId={session.user.id} />;

  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="display">You</AppText>
      </View>
      <ScrollView style={{flex:1}} contentContainerStyle={[styles.content, styles.guest]}>
        <CenteredState
          icon={ShieldCheck}
          title="You're"
          highlighted="signed out."
          detail="Sign in to see your profile, posts and chats."
          action="Sign in"
          onAction={() => router.push(signInRoute('/profile'))}
        />
        <DevAccountSwitcher />
      </ScrollView>
      <BottomBar active="profile" />
    </Screen>
  );
}

function MemberProfile({ userId }: { userId: string }) {
  const [retry,setRetry]=useState(0);
  const [adminUserId, setAdminUserId] = useState<string>();
  const [profile, setProfile] = useState<UserProfile>();
  const [posts, setPosts] = useState<MyPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError(undefined);
      void Promise.all([getMyProfile(), getMyPosts()]).then(
        ([nextProfile, nextPosts]) => {
          if (!active) return;
          if (nextProfile) setProfile(nextProfile);
          setPosts(nextPosts);
          setLoading(false);
        },
        () => {
          if (!active) return;
          setError('Could not load your profile.');
          setLoading(false);
        },
      );
      void isCurrentUserAdmin().then(
        (allowed) => {
          if (active) setAdminUserId(allowed ? userId : undefined);
        },
        () => {
          if (active) setAdminUserId(undefined);
        },
      );
      return () => {
        active = false;
      };
    }, [userId,retry]),
  );

  if (loading || !profile) {
    return (
      <Screen>
        <View style={styles.header}><AppText size="display">You</AppText></View>
        {error ? <ErrorState detail={error} onAction={()=>setRetry(n=>n+1)} /> : <LoadingState />}
        <BottomBar active="profile" />
      </Screen>
    );
  }

  const memberSince = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    year: 'numeric',
  }).format(new Date(profile.createdAt));
  const gives = posts.filter((post) => post.kind === 'give').length;
  const needs = posts.filter((post) => post.kind === 'need').length;

  return (
    <Screen>
      <View style={styles.headerRow}>
        <AppText size="display">You</AppText>
        <Pressable
          accessibilityLabel="Settings"
          accessibilityRole="button"
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Settings color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
        </Pressable>
      </View>
      <ScrollView style={{flex:1}} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.identity}>
          <Avatar
            firstName={profile.firstName}
            photoUrl={profile.photoUrl}
            size="large"
            verified={profile.verified}
          />
          <View style={styles.identityCopy}>
            <AppText size="heading">{profile.firstName || 'Profile unfinished'}</AppText>
            <AppText tone="muted">{profile.firstName ? `Neighbour since ${memberSince}` : 'Add your first name'}</AppText>
          </View>
          <Pressable
            accessibilityLabel={profile.firstName ? "Edit profile" : "Add your first name"}
            onPress={() => router.push('/settings/edit-profile')}
            style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
          >
            <AppText size="small">{profile.firstName ? 'Edit' : 'Add name'}</AppText>
          </Pressable>
        </View>

        <View style={styles.stats}>
          <Stat label="Given" value={gives} />
          <Stat label="Needs" value={needs} />
          <Stat label="Live now" value={posts.filter((post) => post.status === 'open' && !post.removedAt).length} />
        </View>

        <Pressable
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [styles.settingsRow, pressed && styles.pressed]}
        >
          <Settings color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          <AppText size="input" style={styles.grow}>Settings</AppText>
          <ChevronRight color={colors.muted} size={sizes.iconMd} strokeWidth={border.width} />
        </Pressable>

        {userId && adminUserId === userId ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/admin')}
            style={({ pressed }) => [styles.settingsRow, pressed && styles.pressed]}
          >
            <ShieldCheck color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
            <AppText size="input" style={styles.grow}>Admin</AppText>
            <ChevronRight color={colors.muted} size={sizes.iconMd} strokeWidth={border.width} />
          </Pressable>
        ) : null}

        <View style={styles.section}>
          <AppText size="heading">Your posts</AppText>
          {posts.length === 0 ? (
            <CenteredState compact title="No posts" highlighted="yet." detail="Share something with your neighbours." action="Create post" onAction={() => router.push('/post')} />
          ) : (
            posts.map((post) => <ProfilePost key={post.id} post={post} />)
          )}
        </View>

        <DevAccountSwitcher />
      </ScrollView>
      <BottomBar active="profile" />
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.stat}>
      <AppText size="heading">{value}</AppText>
      <AppText size="small" tone="muted">{label}</AppText>
    </View>
  );
}

function ProfilePost({ post }: { post: MyPost }) {
  const Icon = categoryIcons[post.category] ?? Shapes;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/detail/[id]', params: { id: post.id } })}
      style={({ pressed }) => [styles.post, post.removedAt && styles.removed, pressed && styles.pressed]}
    >
      <View style={styles.postImage}>
        {post.photoUrl ? (
          <Image accessibilityLabel={post.note} source={{ uri: post.photoUrl }} style={StyleSheet.absoluteFill} />
        ) : (
          <Icon color={colors.black} size={sizes.iconLg} strokeWidth={border.width} />
        )}
      </View>
      <View style={styles.grow}>
        <OwnedPostText post={post} lines={2} />
      </View>
      <ChevronRight color={colors.muted} size={sizes.iconMd} strokeWidth={border.width} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  removed: { backgroundColor: colors.surfaceLow, opacity: 0.76 },
  guest: { flexGrow: 1 },
  header: { padding: 20 },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  content: { gap: spacing.lg, padding: 20, paddingBottom: spacing.lg },
  identity: { alignItems: 'center', flexDirection: 'row', gap: spacing.md },
  identityCopy: { flex: 1, gap: spacing.xxs },
  iconButton: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  edit: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  stats: {
    borderBottomColor: colors.outlineVariant,
    borderTopColor: colors.outlineVariant,
    borderBottomWidth: border.width,
    borderTopWidth: border.width,
    flexDirection: 'row',
    paddingVertical: spacing.md,
  },
  stat: { alignItems: 'center', flex: 1 },
  settingsRow: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 56,
    paddingHorizontal: spacing.md,
  },
  section: { gap: spacing.sm },
  post: {
    alignItems: 'center',
    borderBottomColor: colors.outlineVariant,
    borderBottomWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  postImage: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderRadius: radius.md,
    height: 56,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 56,
  },
  grow: { flex: 1 },
  error: { color: colors.error, paddingHorizontal: 20 },
  pressed: { opacity: 0.65 },
});
