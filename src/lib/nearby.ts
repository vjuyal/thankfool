import { CoarsePosition, getSessionPosition, getForegroundLocationStatus } from './location';
import { Category, NearbyPost, PostKind } from './types';

import { currentSession } from '@/src/lib/session';
import { supabase } from '@/src/lib/supabase';

type MappedPost = NearbyPost & { distanceM: number; approximateMapPoint: { latitude: number; longitude: number } };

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
  distance_m: number | null;
  available_until: string | null;
  reserved_until: string | null;
  reserved_first_name: string | null;
};

function toNearbyPost(
  row: NearbyPostRow,
  index: number,
  origin?: CoarsePosition,
  photoUrls?: string[],
): NearbyPost {
  return {
    id: row.id,
    userId: row.user_id,
    kind: row.kind,
    category: row.category,
    title: row.note,
    firstName: row.first_name?.trim() || 'Name not added',
    photoUrl: row.photo_url ?? undefined,
    photoUrls,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    giveCount: row.give_count,
    availableUntil: row.available_until ?? undefined,
    reservedUntil: row.reserved_until ?? undefined,
    reservedFirstName: row.reserved_first_name?.trim() || undefined,
    distanceM: origin ? row.distance_m ?? undefined : undefined,
    approximateMapPoint: origin && row.distance_m != null ? approximateMapPoint(row.id, row.distance_m, origin) : undefined,
    featured: index === 0,
    detail: row.kind === 'give' ? 'available now' : 'requested',
    history: `Gave ${row.give_count} ${row.give_count === 1 ? 'time' : 'times'}`,
    description: row.note,
    photoCount: photoUrls?.length || (row.photo_url ? 1 : 0),
  };
}

function approximateMapPoint(id: string, distanceM: number, origin: CoarsePosition) {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  const bearing = (hash / 0xffffffff) * Math.PI * 2;
  const distance = Math.max(50, distanceM);
  return {
    latitude: origin.lat + (Math.cos(bearing) * distance) / 111_320,
    longitude:
      origin.lng +
      (Math.sin(bearing) * distance) / (111_320 * Math.cos((origin.lat * Math.PI) / 180)),
  };
}

export async function getNearbyPosts(): Promise<MappedPost[]> {
  const position = await getSessionPosition();
  const { data, error } = await supabase.rpc('nearby_posts', {
    lat: position.lat,
    lng: position.lng,
    radius_km: RADIUS_KM,
  });

  if (error) throw error;
  return ((data ?? []) as NearbyPostRow[]).map((row, index) =>
    toNearbyPost(row, index, position),
  ) as MappedPost[];
}

export type RemovedPost = {
  removed: true;
  note: string;
  reason: string | null;
  photos: string[];
};
export async function getNearbyPost(
  id: string,
): Promise<NearbyPost | RemovedPost | undefined> {
  const session = await currentSession();
  // Owner RLS keeps removed rows available. Reading this before asking for
  // location also lets the owner open the notice with location turned off.
  const photosResult = session
    ? await supabase
        .from('posts')
        .select('user_id, note, photo_url, photo_urls, removed_at, removal_reason')
        .eq('id', id)
        .maybeSingle()
    : { data: null, error: null };
  if (photosResult.error) throw photosResult.error;
  if (
    photosResult.data?.removed_at &&
    photosResult.data.user_id === session?.user.id
  ) {
    return {
      removed: true as const,
      note: photosResult.data.note as string,
      reason: photosResult.data.removal_reason as string | null,
      photos: (photosResult.data.photo_urls?.length
        ? photosResult.data.photo_urls
        : [photosResult.data.photo_url].filter(Boolean)) as string[],
    };
  }
  // A shared post is readable even if the viewer hasn't enabled Nearby.
  // Only an actual location fix may produce a distance or a map pin.
  const position = await getForegroundLocationStatus()
    .then(status => status === 'granted' ? getSessionPosition() : undefined)
    .catch(() => undefined);
  // get_nearby_post is STRICT and uses the origin only for the distance.
  // A missing fix must never be displayed as a real position.
  const postResult = await supabase
    .rpc('get_nearby_post', {
      post_id: id,
      lat: position?.lat ?? 0,
      lng: position?.lng ?? 0,
    })
    .maybeSingle();

  if (postResult.error) throw postResult.error;
  return postResult.data
    ? toNearbyPost(
        postResult.data as NearbyPostRow,
        0,
        position,
        (photosResult.data?.photo_urls as string[] | undefined) ?? undefined,
      )
    : undefined;
}

export const nearbySampleCopy = {
  searchPlaceholder: 'Search food, clothes, meetups',
} as const;

export const welcomePins = [
  { key: 'biryani', label: 'Veg biryani', image: 'biryani' },
  { key: 'jacket', label: 'Warm jacket', image: 'jacket' },
  { key: 'water', label: 'Water bottles', image: 'water' },
  { key: 'books', label: 'Kids books', image: 'books' },
  { key: 'bread', label: 'Fresh bread', image: 'bread' },
  { key: 'walk', label: 'Walk at 8 PM', image: undefined },
] as const;
