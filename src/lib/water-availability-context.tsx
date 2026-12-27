import { RealtimeChannel } from '@supabase/supabase-js';
import {
  PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, StyleSheet, Vibration, View } from 'react-native';

import { useAuth } from './auth';
import { currentSession, isMissingSession } from './session';
import { supabase } from './supabase';
import {
  PendingWaterAsk,
  ViewerOpenWaterAsk,
  answerWaterAvailability,
  formatSupabaseDiagnostic,
  getPendingOwnedWaterAsks,
  getViewerOpenWaterAsk,
  isLocalQuietHours,
  subscribeToOwnedWaterAsks,
  waterAskRingMs,
} from './water-availability';

import { WaterAskRingCard } from '@/src/components/WaterAskRingCard';

type WaterAvailabilityValue = {
  pendingCount: number;
  refreshPendingWaterAsks: () => Promise<void>;
  viewerOpenAsk?: ViewerOpenWaterAsk;
};

const WaterAvailabilityContext = createContext<WaterAvailabilityValue | null>(null);
const ringedAskIds = new Set<string>();

export function WaterAvailabilityProvider({ children }: PropsWithChildren) {
  const { session, postingBlocked } = useAuth();
  const viewerId = session?.user.id;
  const [askOwner, setAskOwner] = useState<string>();
  const [pendingCount, setPendingCount] = useState(0);
  const [viewerOpenAsk, setViewerOpenAsk] = useState<ViewerOpenWaterAsk>();
  const [ringAsk, setRingAsk] = useState<PendingWaterAsk>();
  const [ringAnswering, setRingAnswering] = useState(false);
  const [ringError, setRingError] = useState<string>();
  const ringTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const considerRing = useCallback((asks: PendingWaterAsk[]) => {
    const now = Date.now();
    const fresh = asks.filter(
      (ask) => now - new Date(ask.askedAt).getTime() < waterAskRingMs,
    );
    const unseen = fresh.filter((ask) => !ringedAskIds.has(ask.id));
    if (unseen.length === 0) return;
    unseen.forEach((ask) => ringedAskIds.add(ask.id));
    if (unseen[0]?.quietHours || isLocalQuietHours()) return;

    const next = unseen[0];
    const remaining = Math.max(
      1,
      waterAskRingMs - (now - new Date(next.askedAt).getTime()),
    );
    if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
    setRingError(undefined);
    setRingAsk(next);
    Vibration.vibrate(120);
    ringTimerRef.current = setTimeout(() => setRingAsk(undefined), remaining);
  }, []);

  const refreshPendingWaterAsks = useCallback(async () => {
    if (!viewerId) return;
    const [asks, nextViewerOpenAsk] = await Promise.all([
      getPendingOwnedWaterAsks(),
      getViewerOpenWaterAsk(),
    ]);
    if (viewerId !== (await currentSession())?.user.id) return;
    setAskOwner(viewerId);
    setPendingCount(asks.length);
    setViewerOpenAsk(nextViewerOpenAsk);
    setRingAsk((current) =>
      current && asks.some((ask) => ask.id === current.id) ? current : undefined,
    );
    considerRing(asks);
  }, [considerRing, viewerId]);

  const answerRing = useCallback(
    async (accepted: boolean) => {
      if (!ringAsk || postingBlocked) return;
      setRingAnswering(true);
      setRingError(undefined);
      try {
        await answerWaterAvailability(ringAsk.id, accepted ? 'yes_now' : 'not_now');
        setRingAsk(undefined);
        await refreshPendingWaterAsks();
      } catch (error) {
        if (isMissingSession(error)) return;
        const diagnostic = formatSupabaseDiagnostic(error);
        if (__DEV__) console.error('[water ring answer]', diagnostic, error);
        setRingError(__DEV__ ? diagnostic : 'That answer did not save. Try again.');
      } finally {
        setRingAnswering(false);
      }
    },
    [postingBlocked, refreshPendingWaterAsks, ringAsk],
  );

  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | undefined;

    if (!session) return;

    const refresh = () => {
      void refreshPendingWaterAsks().catch(() => undefined);
    };

    refresh();
    void subscribeToOwnedWaterAsks(refresh)
      .then((nextChannel) => {
        if (!nextChannel) return;
        if (active) channel = nextChannel;
        else void supabase.removeChannel(nextChannel);
      })
      .catch(() => undefined);

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });

    return () => {
      active = false;
      appStateSubscription.remove();
      if (channel) void supabase.removeChannel(channel);
    };
  }, [refreshPendingWaterAsks, session]);

  useEffect(
    () => () => {
      if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
    },
    [],
  );

  const currentViewer = !!viewerId && askOwner === viewerId;
  const value = useMemo(
    () => ({
      pendingCount: currentViewer ? pendingCount : 0,
      refreshPendingWaterAsks,
      viewerOpenAsk: currentViewer ? viewerOpenAsk : undefined,
    }),
    [pendingCount, refreshPendingWaterAsks, currentViewer, viewerOpenAsk],
  );

  return (
    <WaterAvailabilityContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {currentViewer && ringAsk ? (
          <WaterAskRingCard
            answering={postingBlocked || ringAnswering}
            ask={ringAsk}
            error={ringError}
            onAnswer={(accepted) => void answerRing(accepted)}
          />
        ) : null}
      </View>
    </WaterAvailabilityContext.Provider>
  );
}

export function useWaterAvailability() {
  const value = useContext(WaterAvailabilityContext);
  if (!value) {
    throw new Error('useWaterAvailability must be used inside WaterAvailabilityProvider');
  }
  return value;
}

const styles = StyleSheet.create({ root: { flex: 1 } });
