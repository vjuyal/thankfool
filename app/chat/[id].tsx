import { RealtimeChannel } from '@supabase/supabase-js';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Clock3, HandHeart, PackageCheck, Send } from 'lucide-react-native';
import { type ComponentRef, useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, ConfirmSheet, LoadingState, ThanksCard, ThanksSheet } from '@/src/components';
import { SessionRequired } from '@/src/components/SessionRequired';
import { useAuth } from '@/src/lib/auth';
import {
  ChatDetails,
  ChatMessage,
  ChatPickupState,
  chatSystemText,
  confirmPickup,
  getChatDetails,
  extendHold,
  getChatPickupState,
  getHoldPreview,
  getMessages,
  reservePost,
  sendMessage,
  subscribeToMessages,
} from '@/src/lib/chat';
import { formatHoldUntil } from '@/src/lib/format';
import { supabase } from '@/src/lib/supabase';
import {
  ChatThanks,
  getChatThanks,
  giveThanks,
  setThanksPublished,
  thanksPrefill,
} from '@/src/lib/thanks';
import { border, colors, radius, sizes, spacing, typography } from '@/src/theme';

type ChatRow =
  | { at: string; kind: 'message'; message: ChatMessage }
  | { at: string; kind: 'thanks'; thanks: ChatThanks };

function appendOnce(messages: ChatMessage[], incoming: ChatMessage) {
  return messages.some((message) => message.id === incoming.id)
    ? messages
    : [...messages, incoming];
}

export default function ChatScreen() {
  return (
    <SessionRequired>
      <ChatScreenContent />
    </SessionRequired>
  );
}

function ChatScreenContent() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, postingBlocked } = useAuth();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<ChatRow>>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [details, setDetails] = useState<ChatDetails>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pickup, setPickup] = useState<ChatPickupState>();
  const [thanks, setThanks] = useState<ChatThanks>();
  const [thanksOpen, setThanksOpen] = useState(false);
  const [thanksBusy, setThanksBusy] = useState(false);
  const [thanksError, setThanksError] = useState<string>();
  const [confirmReserve, setConfirmReserve] = useState(false);
  const [confirmPicked, setConfirmPicked] = useState(false);
  const [confirmExtend, setConfirmExtend] = useState(false);
  const [extendPreview, setExtendPreview] = useState<string>();
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [actionBusy, setActionBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let channel: RealtimeChannel | undefined;
      setLoading(true);
      setError(undefined);

      void Promise.all([
        getChatDetails(id),
        getMessages(id),
        getChatPickupState(id),
        getChatThanks(id),
      ])
        .then(([nextDetails, nextMessages, nextPickup, nextThanks]) => {
          if (!active) return;
          setDetails(nextDetails);
          setMessages(nextMessages);
          setPickup(nextPickup);
          setThanks(nextThanks);
        })
        .catch(() => {
          if (active) setError('Could not load this chat.');
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      void subscribeToMessages(id, (message) => {
        if (!active) return;
        setMessages((current) => appendOnce(current, message));
        if (message.kind === 'system') {
          void getChatPickupState(id).then(
            (nextPickup) => { if (active) setPickup(nextPickup); },
            () => { if (active) setError('Could not update this chat.'); },
          );
          void getChatThanks(id).then(
            (nextThanks) => { if (active) setThanks(nextThanks); },
            () => { if (active) setError('Could not update this chat.'); },
          );
        }
      })
        .then((nextChannel) => {
          if (!nextChannel) return;
          if (active) channel = nextChannel;
          else void supabase.removeChannel(nextChannel);
        })
        .catch(() => {
          if (active) setError('Live updates are unavailable.');
        });

      return () => {
        active = false;
        if (channel) void supabase.removeChannel(channel);
      };
    }, [id]),
  );

  const send = async () => {
    if (postingBlocked) return;
    const text = body.trim();
    if (!text) return;
    setBody('');
    setError(undefined);
    try {
      const message = await sendMessage(id, text);
      if (message) setMessages((current) => appendOnce(current, message));
    } catch {
      setBody(text);
      setError('Message did not send. Try again.');
    }
  };

  const isNeed = pickup?.postKind === 'need';
  const reserve = async () => {
    setActionBusy(true);
    setError(undefined);
    try {
      await reservePost(id);
      setPickup(await getChatPickupState(id));
      setConfirmReserve(false);
    } catch {
      setError(isNeed ? 'Could not accept this offer. Try again.' : 'Could not reserve this give. Try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const confirm = async () => {
    setActionBusy(true);
    setError(undefined);
    try {
      await confirmPickup(id);
      setPickup(await getChatPickupState(id));
      setConfirmPicked(false);
    } catch {
      setError(isNeed ? 'Could not confirm the help. Try again.' : 'Could not confirm pickup. Try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const openExtend = async () => {
    setError(undefined);
    const preview = await getHoldPreview(id).catch(() => undefined);
    if (!preview) {
      setError('Could not extend this hold. Try again.');
      setPickup(await getChatPickupState(id));
      return;
    }
    setExtendPreview(preview);
    setConfirmExtend(true);
  };

  const extend = async () => {
    setActionBusy(true);
    setError(undefined);
    try {
      await extendHold(id);
      setPickup(await getChatPickupState(id));
      setMessages(await getMessages(id));
      setConfirmExtend(false);
    } catch {
      setError('Could not extend this hold. Try again.');
    } finally {
      setActionBusy(false);
    }
  };

  const offer = () => {
    setBody(current => current.trim() ? current : 'I can help with this.');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const openThanks = () => {
    setThanksError(undefined);
    setThanksOpen(true);
  };

  const submitThanks = async (text: string | undefined, emoji: string | undefined) => {
    setThanksBusy(true);
    setThanksError(undefined);
    try {
      await giveThanks(id, text, false, emoji);
      setThanks(await getChatThanks(id));
      setThanksOpen(false);
    } catch {
      setThanksError('Could not send this. Try again.');
    } finally {
      setThanksBusy(false);
    }
  };

  const togglePublished = async (published: boolean) => {
    if (!thanks) return;
    setThanksBusy(true);
    try {
      await setThanksPublished(thanks.id, published);
      setThanks(await getChatThanks(id));
    } catch {
      setError('Could not change that. Try again.');
    } finally {
      setThanksBusy(false);
    }
  };

  const rows = useMemo(() => {
    const items: ChatRow[] = messages.map((message) => ({
      at: message.createdAt,
      kind: 'message',
      message,
    }));
    if (thanks) items.push({ at: thanks.createdAt, kind: 'thanks', thanks });
    // The thank-you belongs where it happened, not pinned above the input.
    return items.sort((a, b) => a.at.localeCompare(b.at));
  }, [messages, thanks]);

  if (loading) return <LoadingState />;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={styles.back}
        >
          <ArrowLeft
            color={colors.black}
            size={sizes.iconMd}
            strokeWidth={border.width}
          />
        </Pressable>
        <View style={styles.headerCopy}>
          <AppText size="heading">{details?.otherFirstName ?? 'Chat'}</AppText>
          <AppText numberOfLines={1} size="small" tone="muted">
            {details?.postTitle}
          </AppText>
        </View>
      </View>

      {error && messages.length === 0 ? (
        <View style={styles.centerError}>
          <AppText tone="muted">{error}</AppText>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.messages}
          data={rows}
          keyExtractor={(row) => (row.kind === 'message' ? row.message.id : `thanks-${row.thanks.id}`)}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ref={listRef}
          renderItem={({ item }) => {
            if (item.kind === 'thanks') {
              return (
                <ThanksCard
                  busy={thanksBusy}
                  onTogglePublished={(published) => void togglePublished(published)}
                  otherName={details?.otherFirstName ?? 'your neighbour'}
                  thanks={item.thanks}
                />
              );
            }
            const message = item.message;
            if (message.kind === 'system') {
              // The thank-you card carries this one.
              if (message.body === 'Sent a thank you.') return null;
              return (
                <View style={styles.systemMessage}>
                  <AppText size="small" style={styles.systemMessageText} tone="muted">
                    {chatSystemText(message.body, pickup)}
                  </AppText>
                </View>
              );
            }
            const mine = message.senderId === session?.user.id;
            return (
              <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                <AppText>{message.body}</AppText>
              </View>
            );
          }}
        />
      )}

      <View
        style={[
          styles.composerArea,
          { paddingBottom: Math.max(insets.bottom, spacing.sm) },
        ]}
      >
        {pickup ? (
          <PickupBar
            blocked={postingBlocked}
            busy={actionBusy}
            onConfirm={() => setConfirmPicked(true)}
            onExtend={() => void openExtend()}
            onOffer={offer}
            onReserve={() => setConfirmReserve(true)}
            onThanks={openThanks}
            state={pickup}
            thanked={Boolean(thanks)}
          />
        ) : null}
        {error && messages.length > 0 ? (
          <AppText size="tiny" style={styles.sendError}>
            {error}
          </AppText>
        ) : null}
        <View style={styles.composer}>
          <TextInput
            accessibilityLabel="Message"
            multiline
            onChangeText={setBody}
            editable={!postingBlocked}
            placeholder="Message"
            placeholderTextColor={colors.muted}
            ref={inputRef}
            style={styles.input}
            value={body}
          />
          <Pressable
            accessibilityLabel="Send message"
            disabled={postingBlocked || !body.trim()}
            onPress={() => void send()}
            style={({ pressed }) => [styles.send, (pressed || postingBlocked) && styles.pressed]}
          >
            <Send color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
          </Pressable>
        </View>
      </View>
      <ConfirmSheet
        action={isNeed ? 'Accept help' : 'Reserve'}
        cancelLabel="Not now"
        detail={isNeed
          ? 'It marks your request as matched until you confirm the help.'
          : 'It comes off the board for everyone else until you confirm the pickup.'}
        icon={HandHeart}
        onClose={() => setConfirmReserve(false)}
        onConfirm={() => void reserve()}
        open={confirmReserve}
        pending={actionBusy}
        title={isNeed
          ? `Accept ${details?.otherFirstName ?? 'their'} help?`
          : `Reserve this for ${details?.otherFirstName ?? 'your neighbour'}?`}
      />
      <ConfirmSheet
        action="Confirm"
        cancelLabel="Not now"
        detail={isNeed
          ? 'This closes the request and opens the thank-you.'
          : 'This closes the give and opens the thank-you.'}
        icon={PackageCheck}
        onClose={() => setConfirmPicked(false)}
        onConfirm={() => void confirm()}
        open={confirmPicked}
        pending={actionBusy}
        title={isNeed
          ? `Did ${details?.otherFirstName ?? 'they'} help?`
          : `Did ${details?.otherFirstName ?? 'they'} pick it up?`}
      />
      <ConfirmSheet
        action="Extend hold"
        cancelLabel="Cancel"
        detail={`${details?.otherFirstName ?? 'They'} gets until ${formatHoldUntil(extendPreview ?? '')} instead.`}
        icon={Clock3}
        onClose={() => setConfirmExtend(false)}
        onConfirm={() => void extend()}
        open={confirmExtend}
        pending={actionBusy}
        title="Keep it held?"
      />
      {thanksOpen ? (
        <ThanksSheet
          error={thanksError}
          onClose={() => setThanksOpen(false)}
          onSubmit={(text, emoji) => void submitThanks(text, emoji)}
          pending={thanksBusy}
          prefill={thanksPrefill(details?.postTitle)}
          recipientName={details?.otherFirstName ?? 'your neighbour'}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function PickupBar({
  blocked,
  busy,
  onConfirm,
  onExtend,
  onOffer,
  onReserve,
  onThanks,
  state,
  thanked,
}: {
  blocked: boolean;
  busy: boolean;
  onConfirm: () => void;
  onExtend: () => void;
  onOffer: () => void;
  onReserve: () => void;
  onThanks: () => void;
  state: ChatPickupState;
  thanked: boolean;
}) {
  const isOwner = state.viewerRole === 'giver';
  const need = state.postKind === 'need';
  const name = state.claimerFirstName;
  const holdTime = state.reservedUntil ? formatHoldUntil(state.reservedUntil) : undefined;
  let label: string;
  const actions: { label: string; onPress: () => void; secondary?: boolean }[] = [];

  if (state.postStatus === 'open') {
    if (need) {
      label = isOwner ? `Can ${name} help?` : 'Can you help with this?';
      actions.push(
        isOwner
          ? { label: 'Accept help', onPress: onReserve }
          : { label: 'I can help', onPress: onOffer },
      );
    } else if (state.pickupStatus === 'released') {
      label = 'Hold ended.';
      if (isOwner) actions.push({ label: 'Reserve', onPress: onReserve });
    } else {
      label = isOwner ? `Reserve for ${name}` : 'Waiting for the giver.';
      if (isOwner) actions.push({ label: 'Reserve', onPress: onReserve });
    }
  } else if (state.postStatus === 'reserved') {
    if (need) {
      label = isOwner ? `${name} is helping you.` : 'You’re helping with this.';
      if (isOwner && state.pickupStatus) actions.push({ label: 'Confirm help', onPress: onConfirm });
    } else {
      label = isOwner
        ? `Reserved for ${name}`
        : holdTime
          ? `Yours until ${holdTime}.`
          : 'Reserved for you';
      if (isOwner && state.pickupStatus) actions.push({ label: 'Confirm pickup', onPress: onConfirm });
      if (isOwner && state.canExtend) actions.push({ label: 'Extend', onPress: onExtend, secondary: true });
    }
    if (!state.pickupStatus) label = need ? 'Someone else is helping.' : 'Reserved for someone else.';
  } else if (state.postStatus === 'picked_up') {
    label = need ? 'Help confirmed.' : 'Marked as picked up';
    const canThank = need ? isOwner : !isOwner;
    if (state.pickupStatus && canThank && !thanked) actions.push({ label: 'Say thanks', onPress: onThanks });
  } else {
    label = need ? 'This request has expired.' : 'This give has expired.';
  }

  return (
    <View style={styles.pickupBar}>
      <AppText size="small" style={styles.pickupLabel}>
        {label}
      </AppText>
      {actions.map((item) => (
        <Pressable
          accessibilityRole="button"
          disabled={blocked || busy}
          key={item.label}
          onPress={item.onPress}
          style={({ pressed }) => [
            styles.pickupAction,
            item.secondary && styles.pickupActionSecondary,
            (pressed || busy || blocked) && styles.pressed,
          ]}
        >
          <AppText size="small">{busy ? 'Working…' : item.label}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface, flex: 1 },
  header: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.outlineVariant,
    borderBottomWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    paddingHorizontal: 20,
  },
  back: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  headerCopy: { flex: 1 },
  messages: {
    flexGrow: 1,
    gap: spacing.xs,
    justifyContent: 'flex-end',
    padding: 20,
  },
  bubble: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    maxWidth: '80%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.softYellow },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.white },
  systemMessage: {
    alignItems: 'center',
    alignSelf: 'stretch',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxs,
  },
  systemMessageText: { textAlign: 'center' },
  centerError: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  composerArea: {
    backgroundColor: colors.surface,
    borderTopColor: colors.outlineVariant,
    borderTopWidth: border.width,
    gap: spacing.xs,
    paddingHorizontal: 20,
    paddingTop: spacing.sm,
  },
  composer: { alignItems: 'flex-end', flexDirection: 'row', gap: spacing.xs },
  pickupBar: {
    alignItems: 'center',
    backgroundColor: colors.surfaceLow,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  pickupLabel: { flex: 1 },
  pickupActionSecondary: { backgroundColor: colors.white },
  pickupAction: {
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  input: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    color: colors.black,
    flex: 1,
    fontFamily: typography.family,
    fontSize: typography.body,
    maxHeight: 104,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  send: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  sendError: { color: colors.error },
  pressed: { opacity: 0.65 },
});
