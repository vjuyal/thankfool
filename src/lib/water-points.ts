import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { getDevLocationOverride } from './dev-location';
import { CoarsePosition,getForegroundLocationStatus } from './location';
import { currentSession } from './session';
import { getNearbyWaterPoints } from './water';
import { supabase } from './supabase';
import { WaterType } from './types';

export const waterPointKinds = ['place', 'gate'] as const;
export type WaterPointKind = (typeof waterPointKinds)[number];

export const waterPointTypes: WaterType[] = ['bottled', 'filtered', 'tap'];

export type WaterPointDraft = {
  name: string;
  kind: WaterPointKind;
  waterTypes: WaterType[];
  opensAt?: string;
  closesAt?: string;
  ownerNotes: string[];
  position: CoarsePosition;
};

export type OwnedWaterPoint = WaterPointDraft & {
  id: string;
  createdAt: string;
};

type OwnedWaterPointRow = {
  id: string;
  name: string;
  kind: WaterPointKind;
  lat: number;
  lng: number;
  water_types: WaterType[];
  opens_at: string | null;
  closes_at: string | null;
  owner_notes: string[];
  created_at: string;
};

function toOwnedWaterPoint(row: OwnedWaterPointRow): OwnedWaterPoint {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    position: { lat: row.lat, lng: row.lng },
    waterTypes: row.water_types,
    opensAt: row.opens_at ?? undefined,
    closesAt: row.closes_at ?? undefined,
    ownerNotes: row.owner_notes,
    createdAt: row.created_at,
  };
}

export async function getWaterPointStartPosition(): Promise<CoarsePosition> {
  const devLocation = getDevLocationOverride();
  if (devLocation) return devLocation;

  if (Platform.OS === 'web') {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Location is unavailable. Move the map to set the pin.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
        () => reject(new Error('Location is unavailable. Move the map to set the pin.')),
        { timeout: 12000 },
      );
    });
  }
  let permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted) {
    permission = await Location.requestForegroundPermissionsAsync();
  }
  if (!permission.granted) {
    throw new Error(
      'Location permission is off. Move the map to place the pin manually.',
    );
  }

  try {
    const fix = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { lat: fix.coords.latitude, lng: fix.coords.longitude };
  } catch {
    throw new Error(
      'Your location could not be found. Move the map to place the pin manually.',
    );
  }
}

export async function createWaterPoint(draft: WaterPointDraft) {
  if (!(await currentSession())) return;
  const name = draft.name.trim();
  const ownerNotes = draft.ownerNotes
    .map((note) => note.trim())
    .filter((note) => note.length > 0);
  if (!name) throw new Error('Add the name of the place.');

  const { data, error } = await supabase.rpc('create_water_point', {
    point_name: name,
    point_kind: draft.kind,
    latitude: draft.position.lat,
    longitude: draft.position.lng,
    selected_water_types: draft.waterTypes,
    point_opens_at: draft.opensAt ?? null,
    point_closes_at: draft.closesAt ?? null,
    point_owner_notes: ownerNotes,
  });
  if (error) throw error;
  return data as string;
}

export async function getMyWaterPoints(): Promise<OwnedWaterPoint[]> {
  const session = await currentSession();
  if (!session) return [];

  const { data, error } = await supabase
    .from('water_points')
    .select(
      'id, name, kind, lat, lng, water_types, opens_at, closes_at, owner_notes, created_at',
    )
    .eq('owner_id', session.user.id)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as OwnedWaterPointRow[]).map(toOwnedWaterPoint);
}

export async function getWaterPoint(id: string) {
  const session = await currentSession();
  // Guests can only access the points already available to them in discovery.
  if (!session) {
    if (await getForegroundLocationStatus()!=='granted') return;
    const point=(await getNearbyWaterPoints()).find(row=>row.id===id);
    if(!point)return;
    return {...point, position:{lat:point.lat,lng:point.lng},kind:point.kind as WaterPointKind,waterTypes:point.waterTypes as WaterType[]};
  }

  const { data, error } = await supabase
    .from('water_points')
    .select(
      'id, owner_id, name, kind, lat, lng, water_types, opens_at, closes_at, owner_notes, created_at',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return;
  return { ...toOwnedWaterPoint(data as OwnedWaterPointRow), ownerId: data.owner_id as string };
}

export async function updateWaterPoint(
  id: string,
  draft: WaterPointDraft,
): Promise<void> {
  if (!(await currentSession())) return;
  const { error } = await supabase
    .from('water_points')
    .update({
      name: draft.name.trim(),
      kind: draft.kind,
      lat: draft.position.lat,
      lng: draft.position.lng,
      water_types: draft.waterTypes,
      opens_at: draft.opensAt ?? null,
      closes_at: draft.closesAt ?? null,
      owner_notes: draft.ownerNotes,
    })
    .eq('id', id);
  if (error) throw error;
}

export async function removeWaterPoint(id: string): Promise<void> {
  if (!(await currentSession())) return;
  const { error } = await supabase.from('water_points').delete().eq('id', id);
  if (error) throw error;
}
