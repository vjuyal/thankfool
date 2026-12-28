import { ImagePickerAsset } from 'expo-image-picker';

import { MyPost } from './posts';
import { currentSession } from './session';
import { supabase } from './supabase';

export const PROFILE_PHOTO_BUCKET = 'profile-photos';

export type UserProfile = {
  id: string;
  firstName: string;
  photoUrl?: string;
  verified: boolean;
  createdAt: string;
  giveCount: number;
};

export type BlockedPerson = {
  id: string;
  firstName: string;
  photoUrl?: string;
  blockedAt: string;
};

type BlockedPersonRow = {
  id: string;
  first_name: string | null;
  photo_url: string | null;
  blocked_at: string;
};

type ProfileRow = {
  id: string;
  first_name: string | null;
  photo_url: string | null;
  verified: boolean;
  created_at: string;
  give_count?: number;
};

export type ReportTargetType = 'post' | 'water_point' | 'user';

function toProfile(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    firstName: row.first_name?.trim() ?? '',
    photoUrl: row.photo_url ?? undefined,
    verified: row.verified,
    createdAt: row.created_at,
    giveCount: row.give_count ?? 0,
  };
}

export async function getMyProfile() {
  const session = await currentSession();
  if (!session) return;

  const { data, error } = await supabase
    .from('users')
    .select('id, first_name, photo_url, verified, created_at')
    .eq('id', session.user.id)
    .single();
  if (error) throw error;

  const { count, error: countError } = await supabase
    .from('posts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', session.user.id)
    .eq('kind', 'give');
  if (countError) throw countError;
  return toProfile({ ...(data as ProfileRow), give_count: count ?? 0 });
}

export async function getUserProfile(userId: string): Promise<UserProfile | undefined> {
  if (!(await currentSession())) return;
  const { data, error } = await supabase
    .rpc('get_user_profile', { target_user_id: userId })
    .maybeSingle();
  if (error) throw error;
  return data ? toProfile(data as ProfileRow) : undefined;
}

export async function getUserPosts(userId: string): Promise<MyPost[]> {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase
    .from('posts')
    .select('id, kind, category, note, photo_url, status, expires_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((post) => ({
    id: post.id,
    kind: post.kind,
    category: post.category,
    note: post.note,
    photoUrl: post.photo_url ?? undefined,
    status: post.status,
    expiresAt: post.expires_at,
    createdAt: post.created_at,
  })) as MyPost[];
}

function profilePhotoPath(url?: string) {
  if (!url) return undefined;
  const marker = `/storage/v1/object/public/${PROFILE_PHOTO_BUCKET}/`;
  const index = url.indexOf(marker);
  return index < 0 ? undefined : decodeURIComponent(url.slice(index + marker.length));
}

export async function saveProfile(firstName: string, photo?: ImagePickerAsset) {
  const name = firstName.trim();
  if (!name) throw new Error('Add your first name.');
  const session = await currentSession();
  if (!session) throw new Error('Sign in to edit your profile.');

  const current = await getMyProfile();
  if (!current) throw new Error('Could not load your profile.');
  let photoUrl = current.photoUrl;
  let uploadedPath: string | undefined;

  if (photo) {
    const extension = photo.fileName?.split('.').pop()?.toLowerCase() || 'jpg';
    uploadedPath = `${session.user.id}/${Date.now()}.${extension}`;
    const response = await fetch(photo.uri);
    if (!response.ok) throw new Error('Could not read the selected photo.');
    const { error: uploadError } = await supabase.storage
      .from(PROFILE_PHOTO_BUCKET)
      .upload(uploadedPath, await response.arrayBuffer(), {
        contentType: photo.mimeType ?? 'image/jpeg',
        upsert: false,
      });
    if (uploadError) throw uploadError;
    photoUrl = supabase.storage.from(PROFILE_PHOTO_BUCKET).getPublicUrl(uploadedPath)
      .data.publicUrl;
  }

  const { error } = await supabase
    .from('users')
    .update({ first_name: name, photo_url: photoUrl ?? null })
    .eq('id', session.user.id);
  if (error) {
    if (uploadedPath) await supabase.storage.from(PROFILE_PHOTO_BUCKET).remove([uploadedPath]);
    throw error;
  }

  const oldPath = profilePhotoPath(current.photoUrl);
  if (uploadedPath && oldPath && oldPath !== uploadedPath) {
    await supabase.storage.from(PROFILE_PHOTO_BUCKET).remove([oldPath]);
  }
}

export async function submitReport(
  targetType: ReportTargetType,
  targetId: string,
  reason: string,
) {
  if (!(await currentSession())) return;
  const { data, error } = await supabase.rpc('submit_report', {
    target_type: targetType,
    target_id: targetId,
    reason,
  });
  if (error) throw error;
  return data as string;
}

export async function blockUser(userId: string) {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('block_user', { target_user_id: userId });
  if (error) throw error;
}

export async function unblockUser(userId: string) {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('unblock_user', { target_user_id: userId });
  if (error) throw error;
}

export async function getBlockedPeople(): Promise<BlockedPerson[]> {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase.rpc('get_blocked_people');
  if (error) throw error;
  return ((data ?? []) as BlockedPersonRow[]).map((person) => ({
    id: person.id,
    firstName: person.first_name?.trim() || 'Name not added',
    photoUrl: person.photo_url ?? undefined,
    blockedAt: person.blocked_at,
  }));
}

export async function deleteAccount() {
  if (!(await currentSession())) return;
  const { data, error } = await supabase.functions.invoke('delete-account', { body: {} });
  if (error) throw error;
  if (data?.deleted !== true) throw new Error('Account deletion did not complete.');
  await supabase.auth.signOut({ scope: 'local' });
}

export function emergencyNumberForLocale(locale = Intl.DateTimeFormat().resolvedOptions().locale) {
  const region = locale.split(/[-_]/).at(-1)?.toUpperCase();
  if (region === 'US' || region === 'CA') return '911';
  if (region === 'GB' || region === 'IE') return '999';
  if (region === 'AU') return '000';
  if (region === 'NZ') return '111';
  return '112';
}
