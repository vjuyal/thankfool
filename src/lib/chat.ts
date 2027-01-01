import { RealtimeChannel } from '@supabase/supabase-js';

import { currentSession } from './session';
import { supabase } from './supabase';
import type { PostKind } from './types';

export type ChatDetails = {
  id: string;
  postId: string;
  giverId: string;
  claimerId: string;
  postTitle: string;
  otherFirstName: string;
  createdAt: string;
  lastMessageBody?: string;
  lastMessageAt?: string;
  lastMessageMine?: boolean;
};

export type ChatMessage = {
  id: string;
  chatId: string;
  senderId: string;
  body: string;
  kind: 'text' | 'system';
  createdAt: string;
};

export type ChatPickupState = {
  postKind: PostKind;
  postStatus: 'open' | 'reserved' | 'picked_up' | 'expired';
  pickupStatus?: 'reserved' | 'picked_up' | 'released';
  claimerFirstName: string;
  viewerRole: 'giver' | 'claimer';
  reservedUntil?: string;
  canExtend: boolean;
};

type ChatDetailsRow = {
  id: string;
  post_id: string;
  giver_id: string;
  claimer_id: string;
  post_title: string;
  other_first_name: string | null;
  created_at: string;
  last_message_body: string | null;
  last_message_at: string | null;
  last_message_mine: boolean | null;
};

type ChatMessageRow = {
  id: string;
  chat_id: string;
  sender_id: string;
  body: string;
  kind: 'text' | 'system';
  created_at: string;
};

type ChatPickupStateRow = {
  post_status: ChatPickupState['postStatus'];
  pickup_status: ChatPickupState['pickupStatus'] | null;
  claimer_first_name: string | null;
  viewer_role: ChatPickupState['viewerRole'];
  reserved_until: string | null;
  can_extend: boolean | null;
};

function toDetails(row: ChatDetailsRow): ChatDetails {
  return {
    id: row.id,
    postId: row.post_id,
    giverId: row.giver_id,
    claimerId: row.claimer_id,
    postTitle: row.post_title,
    otherFirstName: row.other_first_name?.trim() || 'Neighbour',
    createdAt: row.created_at,
    lastMessageBody: row.last_message_body ?? undefined,
    lastMessageAt: row.last_message_at ?? undefined,
    lastMessageMine: row.last_message_mine ?? undefined,
  };
}

function toMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    chatId: row.chat_id,
    senderId: row.sender_id,
    body: row.body,
    kind: row.kind,
    createdAt: row.created_at,
  };
}

export async function getOrCreateChat(postId: string) {
  if (!(await currentSession())) return;
  const { data, error } = await supabase.rpc('get_or_create_chat', {
    post_id: postId,
  });
  if (error) throw error;
  if (!data) throw new Error('Chat was not created.');
  return data as string;
}

export async function getChatDetails(chatId: string) {
  if (!(await currentSession())) return;
  const { data, error } = await supabase
    .rpc('get_chat_details', { chat_id: chatId })
    .single();
  if (error) throw error;
  return toDetails(data as ChatDetailsRow);
}

export async function getChats(): Promise<ChatDetails[]> {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase
    .from('chats')
    .select('id')
    .order('created_at', { ascending: false });
  if (error) throw error;
  const chats = await Promise.all((data ?? []).map((chat) => getChatDetails(chat.id)));
  return chats.filter((chat) => chat != null);
}

export async function getMessages(chatId: string): Promise<ChatMessage[]> {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase
    .from('messages')
    .select('id, chat_id, sender_id, body, kind, created_at')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return ((data ?? []) as ChatMessageRow[]).map(toMessage);
}

// Translate existing and realtime pickup events without rewriting anyone's messages.
export function chatSystemText(body: string, state?: ChatPickupState) {
  if (state?.postKind === 'need') {
    if (body.endsWith(' is getting this.')) {
      return state.viewerRole === 'giver'
        ? `${state.claimerFirstName} is helping you.`
        : 'Your offer to help was accepted.';
    }
    if (body === 'Marked as picked up.') return 'Help confirmed.';
  }
  // On a give the giver reads their own action back at them, so say who it was for.
  if (state?.postKind === 'give' && body.endsWith(' is getting this.')) {
    const raw = body.slice(0, body.length - ' is getting this.'.length);
    const name = raw === 'Your neighbor' ? 'your neighbour' : raw;
    return state.viewerRole === 'giver'
      ? `You reserved this for ${name}.`
      : 'The giver reserved this for you.';
  }
  return body.replace(/^Your neighbor /, 'Your neighbour ');
}

export async function getChatPickupState(chatId: string) {
  if (!(await currentSession())) return;
  // The pickup RPC uses the post owner as "giver" for both directions.
  const [pickup, chat] = await Promise.all([
    supabase.rpc('get_chat_pickup_state', { chat_id: chatId }).single(),
    supabase
      .from('chats')
      .select('posts!inner(kind)')
      .eq('id', chatId)
      .single<{ posts: { kind: PostKind } }>(),
  ]);
  if (pickup.error) throw pickup.error;
  if (chat.error) throw chat.error;
  const row = pickup.data as ChatPickupStateRow;
  const postKind = chat.data.posts.kind;
  if (postKind !== 'give' && postKind !== 'need')
    throw new Error('Unknown post direction.');
  return {
    postKind,
    postStatus: row.post_status,
    pickupStatus: row.pickup_status ?? undefined,
    claimerFirstName: row.claimer_first_name?.trim() || 'Neighbour',
    viewerRole: row.viewer_role,
    reservedUntil: row.reserved_until ?? undefined,
    canExtend: row.can_extend === true,
  };
}

export async function reservePost(chatId: string): Promise<void> {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('reserve_post', { chat_id: chatId });
  if (error) throw error;
}

// What the deadline would become if the giver extends it, computed in the
// database so the clamp lives in one place.
export async function getHoldPreview(chatId: string) {
  if (!(await currentSession())) return;
  const { data, error } = await supabase.rpc('hold_preview', { chat_id: chatId });
  if (error) return;
  return (data as string | null) ?? undefined;
}

export async function extendHold(chatId: string) {
  if (!(await currentSession())) return;
  const { data, error } = await supabase.rpc('extend_hold', { chat_id: chatId });
  if (error) throw error;
  return (data as string | null) ?? undefined;
}

// Lets the giver finish the handoff from the post instead of the thread.
export async function getReservedChat(postId: string) {
  if (!(await currentSession())) return;
  const { data, error } = await supabase.rpc('get_my_reserved_chat', { post_id: postId });
  if (error) return;
  const row = ((data ?? []) as { chat_id: string; claimer_first_name: string | null }[])[0];
  if (!row) return;
  return {
    chatId: row.chat_id,
    claimerFirstName: row.claimer_first_name?.trim() || 'They',
  };
}

export async function confirmPickup(chatId: string): Promise<void> {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('confirm_pickup', { chat_id: chatId });
  if (error) throw error;
}

export async function sendMessage(chatId: string, body: string) {
  const session = await currentSession();
  if (!session) return;

  const { data, error } = await supabase
    .from('messages')
    .insert({ chat_id: chatId, sender_id: session.user.id, body })
    .select('id, chat_id, sender_id, body, kind, created_at')
    .single();
  if (error) throw error;
  return toMessage(data as ChatMessageRow);
}

export async function subscribeToMessages(
  chatId: string,
  onMessage: (message: ChatMessage) => void,
): Promise<RealtimeChannel | undefined> {
  const session = await currentSession();
  if (!session) return;
  await supabase.realtime.setAuth(session.access_token);

  return supabase
    .channel(`chat:${chatId}:${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `chat_id=eq.${chatId}`,
      },
      (payload) => onMessage(toMessage(payload.new as ChatMessageRow)),
    )
    .subscribe();
}
