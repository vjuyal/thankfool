import { getSessionPosition } from './location';
import { Category, NearbyPost, PostKind } from './types';

import { supabase } from '@/src/lib/supabase';

export const RADIUS_KM = 3;

type NearbyPostRow = {
  id: string;
  user_id: string;
  kind: PostKind;
  category: Category;
  note: string;
  photo_url: string | null;
  status: string;
  expires_at: string;
  created_at: string;
  first_name: string | null;
  give_count: number;
  distance_m: number;
};

function toNearbyPost(
  row: NearbyPostRow,
  index: number,
  photoUrls?: string[],
): NearbyPost {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    category: row.category,
    title: row.note,
    firstName: row.first_name ?? 'Neighbor',
    photoUrl: row.photo_url ?? undefined,
    photoUrls,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    giveCount: row.give_count,
    distanceM: row.distance_m,
    featured: index === 0,
    detail: row.kind === 'give' ? 'available now' : 'requested',
    history: `Gave ${row.give_count} ${row.give_count === 1 ? 'time' : 'times'}`,
    description: row.note,
    photoCount: photoUrls?.length || (row.photo_url ? 1 : 0),
  };
}

export async function getNearbyPosts(): Promise<NearbyPost[]> {
  const position = await getSessionPosition();
  const { data, error } = await supabase.rpc('nearby_posts', {
    lat: position.lat,
    lng: position.lng,
    radius_km: RADIUS_KM,
  });

  if (error) throw error;
  return ((data ?? []) as NearbyPostRow[]).map((row, index) =>
    toNearbyPost(row, index),
  );
}

export async function getNearbyPost(id: string): Promise<NearbyPost | undefined> {
  const position = await getSessionPosition();
  const [postResult, photosResult] = await Promise.all([
    supabase
      .rpc('get_nearby_post', {
        post_id: id,
        lat: position.lat,
        lng: position.lng,
      })
      .maybeSingle(),
    supabase.from('posts').select('photo_urls').eq('id', id).maybeSingle(),
  ]);

  if (postResult.error) throw postResult.error;
  if (photosResult.error) throw photosResult.error;
  return postResult.data
    ? toNearbyPost(
        postResult.data as NearbyPostRow,
        0,
        (photosResult.data?.photo_urls as string[] | undefined) ?? undefined,
      )
    : undefined;
}

export const nearbySampleCopy = {
  area: `Maple Block, within ${RADIUS_KM} km`,
  searchPlaceholder: 'Search food, water, meetups',
} as const;

export const welcomePins = [
  { key: 'biryani', label: 'Veg biryani', image: 'biryani' },
  { key: 'jacket', label: 'Warm jacket', image: 'jacket' },
  { key: 'water', label: 'Water bottles', image: 'water' },
  { key: 'books', label: 'Kids books', image: 'books' },
  { key: 'bread', label: 'Fresh bread', image: 'bread' },
  { key: 'walk', label: 'Walk at 8 PM', image: undefined },
] as const;
