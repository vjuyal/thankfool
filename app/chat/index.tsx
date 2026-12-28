import { RealtimeChannel } from '@supabase/supabase-js';
import { router, useFocusEffect } from 'expo-router';
import { Droplets, MessageCircle } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  BottomBar,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { useAuth } from '@/src/lib/auth';
import { ChatDetails, getChats } from '@/src/lib/chat';
import { formatDistance, formatRelativeTime } from '@/src/lib/format';
import { isMissingSession } from '@/src/lib/session';
import { supabase } from '@/src/lib/supabase';
import {
  PendingWaterAsk,
  WaterAvailabilityResponse,
  answerWaterAvailability,
  formatAskedAgoLong,
  formatSupabaseDiagnostic,
  getPendingOwnedWaterAsks,
  subscribeToOwnedWaterAsks,
  waterAskRingMs,
} from '@/src/lib/water-availability';
import { useWaterAvailability } from '@/src/lib/water-availability-context';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export default function ChatsScreen() {
  return (
    <SessionRequired>
      <ChatsScreenContent />
    </SessionRequired>
  );
}

function ChatsScreenContent() {
  const { postingBlocked } = useAuth();
  const { refreshPendingWaterAsks } = useWaterAvailability();
  const [chats, setChats] = useState<ChatDetails[]>([]);
  const [waterAsks, setWaterAsks] = useState<PendingWaterAsk[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string>();
  const [answeringId, setAnsweringId] = useState<string>();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(async () => {
    setFailed(false);
    setError(undefined);
    try {
      const [nextChats, nextWaterAsks] = await Promise.all([
        getChats(),
        getPendingOwnedWaterAsks(),
      ]);
      setChats(nextChats);
      setWaterAsks(nextWaterAsks);
    } catch (nextError) {
      if (isMissingSession(nextError)) return;
      setFailed(true);
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[water asks load]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'Could not load chats. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let channel: RealtimeChannel | undefined;
      void load();
      void subscribeToOwnedWaterAsks(() => {
        if (active) void load();
      })
        .then((nextChannel) => {
          if (!nextChannel) return;
          if (active) channel = nextChannel;
          else void supabase.removeChannel(nextChannel);
        })
        .catch(() => undefined);

      return () => {
        active = false;
        if (channel) void supabase.removeChannel(channel);
      };
    }, [load]),
  );

  const answer = async (askId: string, response: WaterAvailabilityResponse) => {
    if (postingBlocked) return;
    setAnsweringId(askId);
    setFailed(false);
    setError(undefined);
    try {
      await answerWaterAvailability(askId, response);
      await Promise.all([load(), refreshPendingWaterAsks()]);
    } catch (nextError) {
      if (isMissingSession(nextError)) return;
      setFailed(true);
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[water ask answer]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'That answer did not save. Try again.');
    } finally {
      setAnsweringId(undefined);
    }
  };

  const empty = chats.length === 0 && waterAsks.length === 0;

  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="display">Chats</AppText>
        <AppText tone="muted">Conversations and Water asks</AppText>
      </View>
      <View style={styles.content}>
        {loading ? <LoadingState /> : null}
        {!loading && failed && empty ? <ErrorState onAction={() => void load()} /> : null}
        {!loading && !failed && empty ? (
          <EmptyState
            action="Browse nearby"
            detail="Messages and active Water asks appear here."
            highlighted="yet."
            onAction={() => router.replace('/search')}
            title="No chats"
          />
        ) : null}
        {!loading && !empty ? (
          <ScrollView style={{flex:1}} contentContainerStyle={styles.list}>
            {waterAsks.length > 0 ? (
              <View style={styles.section}>
                <AppText size="heading">Water asks</AppText>
                {waterAsks.map((ask) => (
                  <View key={ask.id} style={styles.askCard}>
                    <View style={styles.askHeading}>
                      <View style={styles.waterIcon}>
                        <Droplets
                          color={colors.waterInk}
                          size={sizes.iconMd}
                          strokeWidth={border.width}
                        />
                      </View>
                      <View style={styles.copy}>
                        <AppText size="input">{ask.gateName}</AppText>
                        <AppText tone="muted">
                          {now - new Date(ask.askedAt).getTime() < waterAskRingMs
                            ? `${ask.askerFirstName} is asking for water`
                            : `${ask.askerFirstName} asked ${formatAskedAgoLong(ask.askedAt, now)}. Still ok?`}
                        </AppText>
                        {now - new Date(ask.askedAt).getTime() < waterAskRingMs ? (
                          <AppText size="tiny" tone="muted">
                            {ask.distanceM !== undefined
                              ? `${formatDistance(ask.distanceM)} away · just now`
                              : 'Just now'}
                          </AppText>
                        ) : null}
                      </View>
                    </View>
                    <View style={styles.answers}>
                      {([
                        ['yes_now', 'Yes come by'],
                        ['not_now', 'Not right now'],
                      ] as [WaterAvailabilityResponse, string][]).map(
                        ([response, label]) => (
                          <Pressable
                            disabled={postingBlocked || answeringId === ask.id}
                            key={response}
                            onPress={() => void answer(ask.id, response)}
                            style={({ pressed }) => [
                              styles.answer,
                              (pressed || postingBlocked || answeringId === ask.id) && styles.pressed,
                            ]}
                          >
                            <AppText size="small">{label}</AppText>
                          </Pressable>
                        ),
                      )}
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {chats.length > 0 ? (
              <View style={styles.section}>
                <AppText size="heading">Messages</AppText>
                {chats.map((chat) => (
                  <Pressable
                    key={chat.id}
                    onPress={() =>
                      router.push({
                        pathname: '/chat/[id]',
                        params: { id: chat.id },
                      })
                    }
                    style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                  >
                    <View style={styles.icon}>
                      <MessageCircle
                        color={colors.black}
                        size={sizes.iconMd}
                        strokeWidth={border.width}
                      />
                    </View>
                    <View style={styles.copy}>
                      <View style={styles.cardTop}>
                        <AppText size="input">{chat.otherFirstName}</AppText>
                        {chat.lastMessageAt ? (
                          <AppText size="tiny" tone="muted">
                            {formatRelativeTime(chat.lastMessageAt, now)}
                          </AppText>
                        ) : null}
                      </View>
                      <AppText numberOfLines={1} tone="muted">
                        {chat.lastMessageBody
                          ? `${chat.lastMessageMine ? 'You: ' : ''}${chat.lastMessageBody}`
                          : chat.postTitle}
                      </AppText>
                      {chat.lastMessageBody ? (
                        <AppText numberOfLines={1} size="tiny" tone="muted">
                          {chat.postTitle}
                        </AppText>
                      ) : null}
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {failed ? (
              <AppText accessibilityRole="alert" style={styles.error}>
                {error ?? 'That answer did not save. Try again.'}
              </AppText>
            ) : null}
          </ScrollView>
        ) : null}
      </View>
      <BottomBar active="chat" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xxs, paddingHorizontal: 20, paddingTop: 20 },
  content: { flex: 1 },
  list: {
    gap: spacing.lg,
    padding: 20,
    paddingBottom: spacing.lg,
  },
  section: { gap: spacing.sm },
  askCard: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    gap: spacing.sm,
    padding: spacing.sm,
  },
  askHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  waterIcon: {
    alignItems: 'center',
    backgroundColor: colors.waterSurface,
    borderRadius: radius.md,
    height: sizes.cardIcon,
    justifyContent: 'center',
    width: sizes.cardIcon,
  },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  answer: {
    backgroundColor: colors.waterSurface,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  cardTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  card: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  icon: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    height: sizes.cardIcon,
    justifyContent: 'center',
    width: sizes.cardIcon,
  },
  copy: { flex: 1 },
  error: { color: colors.error, textAlign: 'center' },
  pressed: { opacity: 0.65 },
});
