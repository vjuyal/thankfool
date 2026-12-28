import { CoarsePosition, getSessionPosition } from './location';
import { RADIUS_KM } from './nearby';
import { currentSession } from './session';
import { supabase } from './supabase';
import { WaterPoint, WaterType } from './types';
import { formatWaterGateStatus, getWaterGateState } from './water-availability';

type WaterPointRow = {
  id: string;
  owner_id: string;
  owner_first_name: string | null;
  name: string;
  kind: 'place' | 'gate';
  lat: number;
  lng: number;
  water_types: WaterType[];
  opens_at: string | null;
  closes_at: string | null;
  owner_notes: string[];
  created_at: string;
  distance_m: number;
  last_confirmed_at: string | null;
  confirmation_count_month: number | null;
  distinct_confirmers_90d: number | null;
  verified: boolean | null;
  viewer_confirmed: boolean | null;
};

function toWaterPoint(row: WaterPointRow, devicePosition: CoarsePosition): WaterPoint {
  const deviceDistanceM = roundedDistanceM(
    distanceBetween(devicePosition, { lat: row.lat, lng: row.lng }),
  );
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerFirstName: row.owner_first_name?.trim() || 'Neighbour',
    name: row.name,
    kind: row.kind,
    lat: row.lat,
    lng: row.lng,
    waterTypes: row.water_types,
    opensAt: row.opens_at ?? undefined,
    closesAt: row.closes_at ?? undefined,
    ownerNotes: row.owner_notes,
    createdAt: row.created_at,
    distanceM: deviceDistanceM,
    mapDistanceM: row.distance_m,
    lastConfirmedAt: row.last_confirmed_at ?? undefined,
    confirmationCountMonth: row.last_confirmed_at
      ? (row.confirmation_count_month ?? undefined)
      : undefined,
    distinctConfirmers90d: row.last_confirmed_at
      ? (row.distinct_confirmers_90d ?? undefined)
      : undefined,
    verified: row.verified ?? false,
    viewerConfirmed: row.viewer_confirmed ?? false,
  };
}

export async function getNearbyWaterPoints(
  queryCenter?: CoarsePosition,
  signal?: AbortSignal,
): Promise<WaterPoint[]> {
  const devicePosition = await getSessionPosition();
  const center = queryCenter ?? devicePosition;
  let query = supabase.rpc('nearby_water_points_with_confirmations', {
    lat: center.lat,
    lng: center.lng,
    radius_km: RADIUS_KM,
  });
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query;
  if (error) throw error;
  if (signal?.aborted) return [];
  const session = await currentSession();
  const points = ((data ?? []) as WaterPointRow[])
    .map((row) => toWaterPoint(row, devicePosition))
    .sort((a, b) => (a.mapDistanceM ?? 0) - (b.mapDistanceM ?? 0));
  return Promise.all(
    points.map(async (point) =>
      point.kind === 'gate' && session
        ? { ...point, availability: await getWaterGateState(point.id) }
        : point,
    ),
  );
}

function distanceBetween(from: CoarsePosition, to: CoarsePosition) {
  const earthRadiusM = 6_371_000;
  const latitude1 = (from.lat * Math.PI) / 180;
  const latitude2 = (to.lat * Math.PI) / 180;
  const latitudeDelta = ((to.lat - from.lat) * Math.PI) / 180;
  const longitudeDelta = ((to.lng - from.lng) * Math.PI) / 180;
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2;
  return earthRadiusM * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function roundedDistanceM(distanceM: number) {
  const step = distanceM < 1000 ? 50 : 100;
  return Math.floor(distanceM / step) * step;
}

export async function confirmWaterPoint(waterPointId: string) {
  if (!(await currentSession())) return;
  const position = await getSessionPosition();
  const { data, error } = await supabase.rpc('confirm_water_point', {
    water_point_id: waterPointId,
    lat: position.lat,
    lng: position.lng,
  });
  if (error) throw error;
  return data as string;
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
  if (!point.opensAt && !point.closesAt) return 'open 24 hours';
  if (!point.opensAt || !point.closesAt) return 'hours unavailable';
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

export function formatWaterPointStatus(point: WaterPoint, now = Date.now()) {
  return point.kind === 'gate'
    ? formatWaterGateStatus(point.availability, now)
    : formatWaterHours(point);
}
