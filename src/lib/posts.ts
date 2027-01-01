import { ImagePickerAsset } from 'expo-image-picker';

import { getSessionPosition } from './location';
import { currentSession } from './session';
import { supabase } from './supabase';
import { Category, PostKind } from './types';

export const NOTE_LIMIT = 160;
export const POST_PHOTO_BUCKET = 'post-photos';
export const isDevPostingBypass =
  __DEV__ && process.env.EXPO_PUBLIC_DEV_LOGIN === 'true';

export type PostExpiryHours = 6 | 24 | 72;

export type PostDraft = {
  kind: PostKind;
  category: Category;
  note: string;
  expiryHours: PostExpiryHours;
  photos: ImagePickerAsset[];
  availableUntil?: string;
};

export type AvailableUntilChoice = { label: string; value?: string };

// Two plain cut-offs, using the same 8am and 8pm boundaries the hold clock
// already speaks in. A time less than an hour away is not worth offering.
export function availableUntilChoices(now = new Date()): AvailableUntilChoice[] {
  const tonight = new Date(now);
  tonight.setHours(20, 0, 0, 0);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(8, 0, 0, 0);

  const choices: AvailableUntilChoice[] = [{ label: 'No cut-off' }];
  if (tonight.getTime() - now.getTime() > 60 * 60 * 1000) {
    choices.push({ label: '8pm tonight', value: tonight.toISOString() });
  }
  choices.push({ label: '8am tomorrow', value: tomorrow.toISOString() });
  return choices;
}

export type MyPost = {
  id: string;
  kind: PostKind;
  category: Category;
  note: string;
  photoUrl?: string;
  removedAt?: string;
  removalReason?: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  availableUntil?: string;
};

type MyPostRow = {
  id: string;
  kind: PostKind;
  category: Category;
  note: string;
  photo_url: string | null;
  removed_at: string | null;
  removal_reason: string | null;
  status: string;
  expires_at: string;
  created_at: string;
  available_until: string | null;
};

export async function getPostingAccess(): Promise<boolean> {
  const session = await currentSession();
  if (!session) return false;

  const { data, error } = await supabase
    .from('users')
    .select('verified')
    .eq('id', session.user.id)
    .single();
  if (error) throw error;
  return data.verified === true;
}

function extensionFor(asset: ImagePickerAsset) {
  const nameExtension = asset.fileName?.split('.').pop()?.toLowerCase();
  if (nameExtension && /^[a-z0-9]+$/.test(nameExtension)) return nameExtension;
  const mimeExtension = asset.mimeType?.split('/').pop()?.toLowerCase();
  if (mimeExtension && /^[a-z0-9]+$/.test(mimeExtension)) return mimeExtension;
  return 'jpg';
}

async function uploadPhotos(userId: string, photos: ImagePickerAsset[]) {
  const paths: string[] = [];
  const urls: string[] = [];

  try {
    for (const [index, photo] of photos.entries()) {
      const extension = extensionFor(photo);
      const objectPath = `${userId}/${Date.now()}-${index}-${Math.random()
        .toString(36)
        .slice(2)}.${extension}`;
      const response = await fetch(photo.uri);
      if (!response.ok) throw new Error('Could not read the selected photo.');
      const file = await response.arrayBuffer();
      const { error } = await supabase.storage
        .from(POST_PHOTO_BUCKET)
        .upload(objectPath, file, {
          cacheControl: '3600',
          contentType: photo.mimeType ?? 'image/jpeg',
          upsert: false,
        });
      if (error) throw error;
      paths.push(objectPath);
      urls.push(
        supabase.storage.from(POST_PHOTO_BUCKET).getPublicUrl(objectPath).data
          .publicUrl,
      );
    }
    return { paths, urls };
  } catch (error) {
    if (paths.length > 0) {
      await supabase.storage.from(POST_PHOTO_BUCKET).remove(paths);
    }
    throw error;
  }
}

export async function createPost(draft: PostDraft) {
  const note = draft.note.trim();
  if (!note) throw new Error('Add a short note.');
  if (note.length > NOTE_LIMIT) throw new Error('The note is too long.');
  if (draft.photos.length > 3) throw new Error('Choose up to three photos.');

  const session = await currentSession();
  if (!session) return;

  const position = await getSessionPosition();
  const uploaded = await uploadPhotos(session.user.id, draft.photos);
  const expiresAt = new Date(
    Date.now() + draft.expiryHours * 60 * 60 * 1000,
  ).toISOString();

  const { data, error } = await supabase
    .from('posts')
    .insert({
      user_id: session.user.id,
      kind: draft.kind,
      category: draft.category,
      note,
      photo_url: uploaded.urls[0] ?? null,
      photo_urls: uploaded.urls,
      status: 'open',
      expires_at: expiresAt,
      available_until: draft.availableUntil ?? null,
      location: `POINT(${position.lng} ${position.lat})`,
    })
    .select('id')
    .single();

  if (error) {
    if (uploaded.paths.length > 0) {
      await supabase.storage.from(POST_PHOTO_BUCKET).remove(uploaded.paths);
    }
    throw error;
  }
  return data.id;
}

export async function getMyPosts(): Promise<MyPost[]> {
  const session = await currentSession();
  if (!session) return [];

  const { data, error } = await supabase
    .from('posts')
    .select('id, kind, category, note, photo_url, status, expires_at, created_at, available_until, removed_at, removal_reason')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false });
  if (error) throw error;

  return ((data ?? []) as MyPostRow[]).map((post) => ({
    id: post.id,
    kind: post.kind,
    category: post.category,
    note: post.note,
    photoUrl: post.photo_url ?? undefined,
    removedAt: post.removed_at ?? undefined,
    removalReason: post.removal_reason ?? undefined,
    status: post.status,
    expiresAt: post.expires_at,
    createdAt: post.created_at,
    availableUntil: post.available_until ?? undefined,
  }));
}


// Keep a post that is about to end alive for another day. The prompt on the
// owner's own post is the only caller.
export async function renewOwnPost(id: string) {
  if (!(await currentSession())) throw new Error('Sign in to keep your post live.');
  const { error } = await supabase.rpc('renew_own_post', { post_id: id });
  if (error) throw error;
}

// Expire the listing without deleting existing conversations or moderation history.
export async function updateOwnPost(id: string, note: string | null) {
  if (!(await currentSession())) throw new Error('Sign in to manage your posts.');
  const {error}=await supabase.rpc('manage_own_post',{post_id:id,new_note:note});
  if (error) throw error;
}
