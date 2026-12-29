import { router, useLocalSearchParams } from 'expo-router';
import { Ban, Flag, MessageCircle, Shapes } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Avatar, Button, CenteredState, ErrorState, LoadingState, PageHeader, Screen, categoryIcons } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { useAuth } from '@/src/lib/auth';
import { getOrCreateChat } from '@/src/lib/chat';
import { MyPost } from '@/src/lib/posts';
import { UserProfile, getUserPosts, getUserProfile } from '@/src/lib/safety';
import { PublishedThanks, getPublishedThanks } from '@/src/lib/thanks';
import { formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export default function NeighbourProfileScreen() {
  return (
    <SessionRequired>
      <NeighbourProfileScreenContent />
    </SessionRequired>
  );
}

function NeighbourProfileScreenContent() {
  const { postingBlocked } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [profile, setProfile] = useState<UserProfile>();
  const [posts, setPosts] = useState<MyPost[]>([]);
  const [thanks, setThanks] = useState<PublishedThanks[]>([]);
  const [opening, setOpening] = useState(false);

  const [retry,setRetry]=useState(0);
  // The error belongs to the attempt that produced it, so a new id or a retry
  // clears it without resetting state inside the effect.
  const attemptKey = `${id}:${retry}`;
  const [failure, setFailure] = useState<{ key: string; message: string }>();
  useEffect(() => {
    let active = true;
    void Promise.all([getUserProfile(id), getUserPosts(id), getPublishedThanks(id)])
      .then(([nextProfile, nextPosts, nextThanks]) => {
        if (!active) return;
        setProfile(nextProfile);
        setPosts(nextPosts);
        setThanks(nextThanks);
      })
      .catch((nextError) => {
        if (!active) return;
        setFailure({
          key: attemptKey,
          message: __DEV__
            ? formatSupabaseDiagnostic(nextError)
            : 'Could not load this profile.',
        });
      });
    return () => {
      active = false;
    };
  }, [attemptKey, id]);

  const error = failure?.key === attemptKey ? failure.message : undefined;
  if (!profile && !error) return <LoadingState />;
  if (!profile) {
    return <Screen><PageHeader title="Profile" /><ErrorState detail="We couldn’t load this profile." onAction={()=>setRetry(n=>n+1)} /></Screen>;
  }

  const message = async () => {
    if (postingBlocked) return;
    const post = posts.find((item) => item.kind === 'give' && item.status === 'open') ?? posts[0];
    if (!post) return;
    setOpening(true);
    try {
      const chatId = await getOrCreateChat(post.id);
      if (!chatId) return;
      router.push({ pathname: '/chat/[id]', params: { id: chatId } });
    } catch (nextError) {
      setFailure({
        key: attemptKey,
        message: __DEV__
          ? formatSupabaseDiagnostic(nextError)
          : 'Could not open this chat.',
      });
    } finally {
      setOpening(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="Profile" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.identity}>
          <Avatar firstName={profile.firstName} photoUrl={profile.photoUrl} size="large" verified={profile.verified} />
          <AppText size="title">{profile.firstName || 'Profile unfinished'}</AppText>
          <AppText tone="muted">{profile.giveCount} {profile.giveCount === 1 ? 'give' : 'gives'}</AppText>
        </View>
        {thanks.length > 0 ? (
          <View style={styles.section}>
            <AppText size="heading">Thank yous</AppText>
            {thanks.map((item) => (
              <View key={item.id} style={styles.thanks}>
                <AppText size="input">
                  {`${item.emoji ? `${item.emoji} ` : ''}${item.body}`}
                </AppText>
                <AppText size="small" tone="muted">{item.authorLabel}</AppText>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.section}>
          <AppText size="heading">Active posts</AppText>
          {posts.length === 0 ? <CenteredState compact title="No active" highlighted="posts." detail="This neighbour has no open gives or needs." action="Browse nearby" onAction={()=>router.replace("/search")} /> : posts.map((post) => <NeighbourPost key={post.id} post={post} />)}
        </View>
        <View style={styles.actions}>
          {posts.length > 0 ? <Button disabled={postingBlocked || opening} icon={MessageCircle} label={opening ? 'Opening…' : 'Message'} onPress={() => void message()} /> : null}
          <Button
            icon={Flag}
            label="Report"
            onPress={() => router.push({ pathname: '/report', params: { targetType: 'user', targetId: profile.id, targetName: profile.firstName || 'Neighbour', targetOwnerId: profile.id, ownerName: profile.firstName || 'Neighbour' } })}
            variant="white"
          />
          <Button icon={Ban} label={'Block ' + (profile.firstName || 'this neighbour')} onPress={() => router.push({ pathname: '/block', params: { userId: profile.id, name: profile.firstName || 'this neighbour' } })} variant="white" />
        </View>
        {error ? <AppText accessibilityRole="alert" style={styles.error}>{error}</AppText> : null}
      </ScrollView>
    </Screen>
  );
}

function NeighbourPost({ post }: { post: MyPost }) {
  const Icon = categoryIcons[post.category] ?? Shapes;
  return (
    <Pressable onPress={() => router.push({ pathname: '/detail/[id]', params: { id: post.id } })} style={styles.post}>
      <View style={styles.postImage}>
        {post.photoUrl ? <Image accessibilityLabel={post.note} source={{ uri: post.photoUrl }} style={StyleSheet.absoluteFill} /> : <Icon color={colors.black} size={sizes.iconLg} strokeWidth={border.width} />}
      </View>
      <View style={styles.grow}>
        <AppText size="input" numberOfLines={2}>{post.note}</AppText>
        <AppText size="small" tone="muted">{post.kind === 'give' ? 'Gives' : 'Needs'} · {post.status.replace('_', ' ')}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, padding: 20 },
  identity: { alignItems: 'center', gap: spacing.xs },
  section: { gap: spacing.sm },
  thanks: { borderColor: colors.outlineVariant, borderRadius: radius.lg, borderWidth: border.width, gap: spacing.xxs, padding: spacing.md },
  post: { alignItems: 'center', borderBottomColor: colors.outlineVariant, borderBottomWidth: border.width, flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm },
  postImage: { alignItems: 'center', backgroundColor: colors.softYellow, borderRadius: radius.md, height: 64, justifyContent: 'center', overflow: 'hidden', width: 64 },
  grow: { flex: 1 },
  actions: { gap: spacing.sm },
  error: { color: colors.error, margin: 20 },
});
