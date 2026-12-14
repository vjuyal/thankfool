import { router, useFocusEffect } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  BottomBar,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from '@/src/components';
import { ChatDetails, getChats } from '@/src/lib/chat';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export default function ChatsScreen() {
  const [chats, setChats] = useState<ChatDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setChats(await getChats());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <View style={styles.header}>
        <AppText size="display">Chats</AppText>
        <AppText tone="muted">Your conversations</AppText>
      </View>
      <View style={styles.content}>
        {loading ? <LoadingState /> : null}
        {!loading && failed ? <ErrorState onAction={() => void load()} /> : null}
        {!loading && !failed && chats.length === 0 ? (
          <EmptyState
            action="Browse nearby"
            detail="Message a neighbor from a give to start chatting."
            highlighted="yet."
            onAction={() => router.replace('/search')}
            title="No chats"
          />
        ) : null}
        {!loading && !failed && chats.length > 0 ? (
          <ScrollView contentContainerStyle={styles.list}>
            {chats.map((chat) => (
              <Pressable
                key={chat.id}
                onPress={() =>
                  router.push({ pathname: '/chat/[id]', params: { id: chat.id } })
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
                  <AppText size="input">{chat.otherFirstName}</AppText>
                  <AppText numberOfLines={1} tone="muted">
                    {chat.postTitle}
                  </AppText>
                </View>
              </Pressable>
            ))}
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
    gap: spacing.sm,
    padding: 20,
    paddingBottom: sizes.bottomBarClearance,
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
  pressed: { opacity: 0.65 },
});
