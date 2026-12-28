import { RealtimeChannel } from '@supabase/supabase-js';

import { currentSession, isMissingSession } from './session';
import { supabase } from './supabase';

export type WaterAvailabilityResponse =
  'yes_now' | 'ten_minutes' | 'help_yourself' | 'not_now';

export type WaterGateState = {
  observedAt: number;
  isOwner: boolean;
  activeResponse?: WaterAvailabilityResponse;
  activeConfirmedUntil?: string;
  viewerAskId?: string;
  viewerResponse?: WaterAvailabilityResponse;
  viewerAskedAt?: string;
  viewerAnsweredAt?: string;
  viewerConfirmedUntil?: string;
  viewerQuietHours: boolean;
};

export type ViewerOpenWaterAsk = {
  waterPointId: string;
  askedAt: string;
};

export type PendingWaterAsk = {
  id: string;
  waterPointId: string;
  gateName: string;
  askerId: string;
  askerFirstName: string;
  askedAt: string;
  distanceM?: number;
  quietHours: boolean;
};

export type WaterAskPhase =
  | 'none'
  | 'ringing'
  | 'quiet'
  | 'waiting'
  | 'accepted'
  | 'declined'
  | 'expired';

type WaterGateStateRow = {
  is_owner: boolean;
  active_response: WaterAvailabilityResponse | null;
  active_confirmed_until: string | null;
  viewer_ask_id: string | null;
  viewer_response: WaterAvailabilityResponse | null;
  viewer_asked_at: string | null;
  viewer_answered_at: string | null;
  viewer_confirmed_until: string | null;
  viewer_quiet_hours: boolean | null;
};

type PendingWaterAskRow = {
  id: string;
  water_point_id: string;
  gate_name: string;
  asker_id: string;
  asker_first_name: string | null;
  asked_at: string;
  distance_m: number | null;
  quiet_hours: boolean;
};

export const waterResponseLabels: Record<WaterAvailabilityResponse, string> = {
  yes_now: 'Yes, come now',
  ten_minutes: 'Give me ten minutes',
  help_yourself: 'Help yourself, it is outside',
  not_now: 'Not right now',
};

export const waterResponseOptions = Object.entries(waterResponseLabels) as [
  WaterAvailabilityResponse,
  string,
][];

export const waterAskRingMs = 60 * 1000;
export const waterAskWindowMs = 20 * 60 * 1000;

export function formatSupabaseDiagnostic(error: unknown): string {
  if (isMissingSession(error)) return 'Please sign in to continue.';
  if (!error || typeof error !== 'object') return String(error);
  const value = error as {
    message?: unknown;
    code?: unknown;
    details?: unknown;
    hint?: unknown;
  };
  return [
    `message: ${String(value.message ?? 'Unknown Supabase error')}`,
    `code: ${String(value.code ?? 'none')}`,
    `details: ${String(value.details ?? 'none')}`,
    `hint: ${String(value.hint ?? 'none')}`,
  ].join('\n');
}

function toGateState(row?: WaterGateStateRow | null): WaterGateState {
  return {
    observedAt: Date.now(),
    isOwner: row?.is_owner ?? false,
    activeResponse: row?.active_response ?? undefined,
    activeConfirmedUntil: row?.active_confirmed_until ?? undefined,
    viewerAskId: row?.viewer_ask_id ?? undefined,
    viewerResponse: row?.viewer_response ?? undefined,
    viewerAskedAt: row?.viewer_asked_at ?? undefined,
    viewerAnsweredAt: row?.viewer_answered_at ?? undefined,
    viewerConfirmedUntil: row?.viewer_confirmed_until ?? undefined,
    viewerQuietHours: row?.viewer_quiet_hours ?? false,
  };
}

export function isLocalQuietHours(now = new Date()): boolean {
  const hour = now.getHours();
  return hour >= 22 || hour < 7;
}

// The gate-state result and the ask parameters gained quiet hours together.
let supportsQuietHours = false;

export async function getWaterGateState(waterPointId: string): Promise<WaterGateState> {
  if (!(await currentSession())) return toGateState();
  const { data, error } = await supabase
    .rpc('get_water_gate_state', { water_point_id: waterPointId })
    .maybeSingle();
  if (error) throw error;
  if (data && typeof data === 'object') supportsQuietHours = 'viewer_quiet_hours' in data;
  return toGateState(data as WaterGateStateRow | null);
}

export async function askWaterAvailability(
  waterPointId: string,
  distanceM: number,
): Promise<WaterGateState> {
  if (!(await currentSession())) return toGateState();
  const { error } = await supabase.rpc('ask_water_availability', {
    water_point_id: waterPointId,
    distance_m: distanceM,
    ...(supportsQuietHours ? { quiet_hours: isLocalQuietHours() } : {}),
  });
  if (error) throw error;
  return getWaterGateState(waterPointId);
}

export async function answerWaterAvailability(
  askId: string,
  response: WaterAvailabilityResponse,
): Promise<void> {
  if (!(await currentSession())) return;
  const { error } = await supabase.rpc('answer_water_availability', {
    ask_id: askId,
    answer: response,
  });
  if (error) throw error;
}

export async function getPendingOwnedWaterAsks(): Promise<PendingWaterAsk[]> {
  if (!(await currentSession())) return [];
  const { data, error } = await supabase.rpc('get_pending_water_availability_asks');
  if (error) throw error;
  return ((data ?? []) as PendingWaterAskRow[]).map((row) => ({
    id: row.id,
    waterPointId: row.water_point_id,
    gateName: row.gate_name,
    askerId: row.asker_id,
    askerFirstName: row.asker_first_name?.trim() || 'Neighbour',
    askedAt: row.asked_at,
    distanceM: row.distance_m ?? undefined,
    quietHours: row.quiet_hours,
  }));
}

export async function getViewerOpenWaterAsk(): Promise<
  ViewerOpenWaterAsk | undefined
> {
  const session = await currentSession();
  if (!session) return undefined;
  const { data, error } = await supabase
    .from('water_availability_asks')
    .select('water_point_id, asked_at')
    .eq('asker_id', session.user.id)
    .is('response', null)
    .gt('asked_at', new Date(Date.now() - waterAskWindowMs).toISOString())
    .order('asked_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return undefined;
  return { waterPointId: data.water_point_id, askedAt: data.asked_at };
}

async function authenticatedChannel(name: string): Promise<RealtimeChannel | undefined> {
  const session = await currentSession();
  if (!session) return;
  await supabase.realtime.setAuth(session.access_token);
  return supabase.channel(name);
}

export async function subscribeToWaterPointAvailability(
  waterPointId: string,
  onChange: () => void,
): Promise<RealtimeChannel | undefined> {
  const channel = await authenticatedChannel(`water-point:${waterPointId}:${Date.now()}`);
  if (!channel) return;
  return channel
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'water_availability_asks',
        filter: `water_point_id=eq.${waterPointId}`,
      },
      onChange,
    )
    .subscribe();
}

export async function subscribeToOwnedWaterAsks(
  onChange: () => void,
): Promise<RealtimeChannel | undefined> {
  const channel = await authenticatedChannel(`owned-water-asks:${Date.now()}`);
  if (!channel) return;
  return channel
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'water_availability_asks',
      },
      onChange,
    )
    .subscribe();
}

export function formatWaterGateStatus(state?: WaterGateState, now = Date.now()): string {
  const confirmedUntil = state?.activeConfirmedUntil
    ? new Date(state.activeConfirmedUntil).getTime()
    : 0;
  if (confirmedUntil <= now) return 'not confirmed today';

  const remainingMinutes = Math.max(1, Math.ceil((confirmedUntil - now) / 60_000));
  const hours = Math.floor(remainingMinutes / 60);
  const minutes = remainingMinutes % 60;
  if (!hours) return `${minutes} min left`;
  if (!minutes) return `${hours} h left`;
  return `${hours} h ${minutes} min left`;
}

export function isWaterAskWaiting(state?: WaterGateState, now = Date.now()): boolean {
  if (!state?.viewerAskId || state.viewerResponse || !state.viewerAskedAt) return false;
  return new Date(state.viewerAskedAt).getTime() + waterAskWindowMs > now;
}

export function formatWaterAskTimeLeft(
  state?: WaterGateState,
  now = Date.now(),
): string | undefined {
  if (!isWaterAskWaiting(state, now) || !state?.viewerAskedAt) return undefined;
  const remainingMinutes = Math.max(
    1,
    Math.ceil(
      (new Date(state.viewerAskedAt).getTime() + waterAskWindowMs - now) / 60_000,
    ),
  );
  const hours = Math.floor(remainingMinutes / 60);
  const minutes = remainingMinutes % 60;
  if (!hours) return `${minutes} min left`;
  if (!minutes) return `${hours} h left`;
  return `${hours} h ${minutes} min left`;
}

export function getWaterAskPhase(
  state?: WaterGateState,
  now = Date.now(),
): WaterAskPhase {
  if (!state?.viewerAskId || !state.viewerAskedAt) return 'none';
  if (state.viewerResponse === 'not_now') return 'declined';
  if (
    state.viewerResponse &&
    state.viewerConfirmedUntil &&
    new Date(state.viewerConfirmedUntil).getTime() > now
  ) {
    return 'accepted';
  }
  const elapsed = now - new Date(state.viewerAskedAt).getTime();
  if (elapsed >= waterAskWindowMs) return 'expired';
  if (!state.viewerResponse && state.viewerQuietHours) return 'quiet';
  if (!state.viewerResponse && elapsed < waterAskRingMs) return 'ringing';
  if (!state.viewerResponse) return 'waiting';
  return 'expired';
}

export function getWaterAskRingSecondsLeft(
  state?: WaterGateState,
  now = Date.now(),
): number {
  if (!state?.viewerAskedAt) return 0;
  return Math.max(
    0,
    Math.ceil(
      (new Date(state.viewerAskedAt).getTime() + waterAskRingMs - now) / 1_000,
    ),
  );
}

export function formatWaterAskDeadline(
  state?: WaterGateState,
): string | undefined {
  if (!state?.viewerAskedAt) return undefined;
  const deadline = new Date(
    new Date(state.viewerAskedAt).getTime() + waterAskWindowMs,
  );
  return deadline.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatAskedAgo(askedAt: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(askedAt).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
}

export function formatAskedAgoLong(askedAt: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(askedAt).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
}
