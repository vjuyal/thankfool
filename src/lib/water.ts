import { getSessionPosition } from './location';
import { RADIUS_KM } from './nearby';
import { supabase } from './supabase';
import { WaterPoint, WaterType } from './types';

type WaterPointRow = {
  id: string;
  name: string;
  kind: 'place';
  lat: number;
  lng: number;
  water_types: WaterType[];
  opens_at: string;
  closes_at: string;
  owner_notes: string[];
  created_at: string;
  distance_m: number;
};

function toWaterPoint(
  row: WaterPointRow,
  origin: { lat: number; lng: number },
): WaterPoint {
  const metersEast =
    (row.lng - origin.lng) *
    111_320 *
    Math.cos((origin.lat * Math.PI) / 180);
  const metersNorth = (row.lat - origin.lat) * 111_320;
  const mapScale = 118 / (RADIUS_KM * 1000);
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    lat: row.lat,
    lng: row.lng,
    waterTypes: row.water_types,
    opensAt: row.opens_at,
    closesAt: row.closes_at,
    ownerNotes: row.owner_notes,
    createdAt: row.created_at,
    distanceM: row.distance_m,
    mapX: Math.max(28, Math.min(362, 185 + metersEast * mapScale)),
    mapY: Math.max(40, Math.min(330, 185 - metersNorth * mapScale)),
  };
}

export async function getNearbyWaterPoints(): Promise<WaterPoint[]> {
  const position = await getSessionPosition();
  const { data, error } = await supabase.rpc('nearby_water_points', {
    lat: position.lat,
    lng: position.lng,
    radius_km: RADIUS_KM,
  });
  if (error) throw error;
  return ((data ?? []) as WaterPointRow[]).map((row) =>
    toWaterPoint(row, position),
  );
}

function minutesFromTime(value: string) {
  const [hours = '0', minutes = '0'] = value.split(':');
  return Number(hours) * 60 + Number(minutes);
}

function formatTime(value: string) {
  const minutes = minutesFromTime(value);
  const hours = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hours >= 12 ? 'pm' : 'am';
  const twelveHour = hours % 12 || 12;
  return `${twelveHour}${minute ? `:${String(minute).padStart(2, '0')}` : ''}${suffix}`;
}

export function formatWaterHours(point: Pick<WaterPoint, 'opensAt' | 'closesAt'>) {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const opens = minutesFromTime(point.opensAt);
  const closes = minutesFromTime(point.closesAt);
  const openNow =
    opens <= closes
      ? currentMinutes >= opens && currentMinutes < closes
      : currentMinutes >= opens || currentMinutes < closes;

  return openNow
    ? `open now, until ${formatTime(point.closesAt)}`
    : `closed now, opens ${formatTime(point.opensAt)}`;
}
