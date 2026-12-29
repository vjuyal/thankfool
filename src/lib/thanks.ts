import { currentSession } from './session';
import { supabase } from './supabase';

export const THANKS_MAX_LENGTH = 200;

export type ChatThanks = {
  id: string;
  body?: string;
  emoji?: string;
  allowName: boolean;
  publishedAt?: string;
  createdAt: string;
  viewerIsGiver: boolean;
};

export type PublishedThanks = {
  id: string;
  body: string;
  emoji?: string;
  authorLabel: string;
  createdAt: string;
};

type ChatThanksRow = {
  id: string;
  body: string | null;
  emoji: string | null;
  allow_name: boolean;
  published_at: string | null;
  created_at: string;
  viewer_is_giver: boolean;
};

type PublishedThanksRow = {
  id: string;
  body: string;
  emoji: string | null;
  author_label: string;
  created_at: string;
};

// The blank is what makes this easy to write, so it starts filled with the
// thing itself. A sentence with one word missing beats an empty box.
export function thanksPrefill(note: string | undefined) {
  const clean = (note ?? '').trim().replace(/[.!]+$/, '');
  if (!clean) return 'Thank you for this.';
  // Notes read as "thing, how much" ("Stroller, barely used"), so the first
  // part is the thing. A phrase like "water for a table" takes no article, so
  // it falls back to the plain sentence.
  const head = clean.split(',')[0].trim();
  const usable = head.length > 0 && head.length <= 40 && !/\bfor\b/i.test(head);
  if (!usable) return 'Thank you for this.';
  const softened = /^[A-Z][a-z]/.test(head)
    ? head.charAt(0).toLowerCase() + head.slice(1)
    : head;
  return `Thank you for the ${softened}.`;
}

export async function getChatThanks(chatId: string): Promise<ChatThanks | undefined> {
  if (!(await currentSession())) return;
  const { data, error } = await supabase.rpc('get_chat_thanks', { chat_id: chatId });
  // A chat has to open whether or not this read works, so a failure here just
  // means no card.
  if (error) return;
  const row = ((data ?? []) as ChatThanksRow[])[0];
  if (!row) return;
  return {
    id: row.id,
    body: row.body ?? undefined,
    emoji: row.emoji ?? undefined,
    allowName: row.allow_name,
    publishedAt: row.published_at ?? undefined,
    createdAt: row.created_at,
    viewerIsGiver: row.viewer_is_giver,
  };
}

export async function giveThanks(
  chatId: string,
  body: string | undefined,
  allowName: boolean,
  emoji: string | undefined,
): Promise<void> {
  if (!(await currentSession())) return;
  const trimmed = body?.trim() || undefined;
  if (!trimmed && !emoji) throw new Error('Pick an emoji or write a line.');
  const { error } = await supabase.rpc('give_thanks', {
    chat_id: chatId,
    body: trimmed ?? null,
    allow_name: allowName,
    emoji: emoji ?? null,
  });
  if (error) throw error;
}

export async function setThanksPublished(thanksId: string, published: boolean) {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('set_thanks_published', {
    thanks_id: thanksId,
    published,
  });
  if (error) throw error;
}

export async function getPublishedThanks(userId: string): Promise<PublishedThanks[]> {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase.rpc('get_published_thanks', {
    target_user_id: userId,
  });
  // Same reasoning as the chat read: a profile still loads without this.
  if (error) return [];
  return ((data ?? []) as PublishedThanksRow[]).map((row) => ({
    id: row.id,
    body: row.body,
    emoji: row.emoji ?? undefined,
    authorLabel: row.author_label,
    createdAt: row.created_at,
  }));
}
