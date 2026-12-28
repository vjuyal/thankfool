import { RealtimeChannel } from '@supabase/supabase-js';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { Check, ChevronDown, ChevronUp, Droplet } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Vibration,
  View,
  type ViewStyle,
} from 'react-native';

import { AppText } from './AppText';

import { useAuth } from '@/src/lib/auth';
import { formatDistance } from '@/src/lib/format';
import { RADIUS_KM } from '@/src/lib/nearby';
import { requireVerification, signInRoute } from '@/src/lib/onboarding';
import { isMissingSession } from '@/src/lib/session';
import { supabase } from '@/src/lib/supabase';
import { WaterPoint } from '@/src/lib/types';
import { formatWaterHours, confirmWaterPoint } from '@/src/lib/water';
import {
  WaterGateState,
  askWaterAvailability,
  formatWaterAskDeadline,
  formatSupabaseDiagnostic,
  getWaterAskPhase,
  getWaterAskRingSecondsLeft,
  getWaterGateState,
  subscribeToWaterPointAvailability,
  waterAskWindowMs,
} from '@/src/lib/water-availability';
import { useWaterAvailability } from '@/src/lib/water-availability-context';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

type NearestWaterStripProps = {
  activePointId?: string;
  desktop?:boolean;
  availableHeight: number;
  deviceCentered: boolean;
  error?: string;
  level: WaterSheetLevel;
  onAvailabilityChange: (pointId: string, state: WaterGateState) => void;
  onHeightChange: (height: number, expandedPointId?: string) => void;
  onLevelChange: (level: WaterSheetLevel) => void;
  onRefresh: () => Promise<void>;
  onSelect: (point: WaterPoint) => void;
  points: WaterPoint[];
  viewerId?: string;
};

export type WaterSheetLevel = 'peek' | 'rest' | 'tall';

const sheetControlHeight = 48;
const collapsedRowHeight = 72;
const peekHeight = 56;
const restHeight = sheetControlHeight + collapsedRowHeight * 3;
const maximumRaisedHeight = 460;
const minimumVisibleMapBand = 120;
const adjacentRowReveal = 24;
const navPadding = spacing.sm;

export function NearestWaterStrip({
  activePointId,
  availableHeight,desktop,
  deviceCentered,
  error,
  level,
  onAvailabilityChange,
  onHeightChange,
  onLevelChange,
  onRefresh,
  onSelect,
  points,
  viewerId,
}: NearestWaterStripProps) {
  const { refreshPendingWaterAsks, viewerOpenAsk } = useWaterAvailability();
  const [height] = useState(() => new Animated.Value(restHeight + navPadding));
  const measuredHeightRef = useRef(0);
  const previousActivePointRef = useRef<string | undefined>(undefined);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [rowLayouts, setRowLayouts] = useState<Record<string, { height: number; y: number }>>({});
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [toast, setToast] = useState<string>();
  const sortedPoints = useMemo(
    () =>
      [...points].sort(
        (a, b) => (a.mapDistanceM ?? a.distanceM) - (b.mapDistanceM ?? b.distanceM),
      ),
    [points],
  );
  const tallHeight = desktop ? availableHeight : Math.max(
    restHeight + navPadding,
    Math.min(maximumRaisedHeight + navPadding, availableHeight - minimumVisibleMapBand),
  );
  const listViewportHeight = Math.max(180, tallHeight - navPadding - sheetControlHeight);
  const openRowMaxHeight = Math.max(156, listViewportHeight - adjacentRowReveal);
  const visiblePoints = useMemo(() => {
    if (level === 'peek') return [];
    if (level === 'tall') return sortedPoints;
    return sortedPoints.slice(0, 3);
  }, [level, sortedPoints]);
  const openNextSharedPoint = useCallback(
    (current: WaterPoint) => {
      const shared = sortedPoints.filter(
        (point) => point.kind === 'gate' && point.id !== current.id,
      );
      const next =
        shared.find((point) => point.distanceM > current.distanceM) ?? shared[0];
      if (next) onSelect(next);
    },
    [onSelect, sortedPoints],
  );

  const heightForLevel = useCallback(
    (nextLevel: WaterSheetLevel) =>
      nextLevel === 'peek'
        ? peekHeight + navPadding
        : nextLevel === 'rest'
          ? restHeight + navPadding
          : tallHeight,
    [tallHeight],
  );

  const animateSheet = useCallback(
    (nextLevel: WaterSheetLevel) => {
      Animated.timing(height, {
        duration: nextLevel === 'tall' ? 240 : 180,
        easing: Easing.out(Easing.cubic),
        toValue: heightForLevel(nextLevel),
        useNativeDriver: false,
      }).start();
    },
    [height, heightForLevel],
  );

  useEffect(() => {
    if(!desktop) animateSheet(level);
    return () => height.stopAnimation();
  }, [animateSheet, height, level,desktop]);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const lastPoint = visiblePoints.at(-1);
  const lastRowHeight = lastPoint ? rowLayouts[lastPoint.id]?.height : undefined;
  const rowStarts = useMemo(
    () =>
      visiblePoints.map((point) =>
        Math.max(0, (rowLayouts[point.id]?.y ?? 0) - spacing.md),
      ),
    [rowLayouts, visiblePoints],
  );

  const scrollToActive = useCallback(() => {
    if (level !== 'tall' || !activePointId) return;
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      const row = rowLayouts[activePointId];
      if (!row) return;
      // Align the top edge with a whole row. Only the bottom may preview a partial row.
      const isLast = sortedPoints.at(-1)?.id === activePointId;
      const spaceAbove = listViewportHeight - row.height - (isLast ? 0 : adjacentRowReveal);
      const rowTop = Math.max(0, row.y - spacing.md);
      const firstVisible = rowStarts.find((start) => start >= rowTop - spaceAbove);
      const y = Math.min(rowTop, firstVisible ?? rowTop);
      scrollRef.current?.scrollTo({ animated: true, y });
    }, 260);
  }, [activePointId, level, listViewportHeight, rowLayouts, rowStarts, sortedPoints]);

  useEffect(() => {
    scrollToActive();
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, [scrollToActive]);

  let dragStartHeight = heightForLevel(level);
  const panResponder = PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 4,
    onPanResponderGrant: () => {
      height.stopAnimation((value) => {
        dragStartHeight = value;
      });
    },
    onPanResponderMove: (_event, gesture) => {
      height.setValue(
        Math.max(
          heightForLevel('peek'),
          Math.min(tallHeight, dragStartHeight - gesture.dy),
        ),
      );
    },
    onPanResponderRelease: (_event, gesture) => {
      let nextLevel = level;
      if (gesture.dy < -20 || gesture.vy < -0.35) {
        nextLevel = level === 'peek' ? 'rest' : 'tall';
      } else if (gesture.dy > 20 || gesture.vy > 0.35) {
        nextLevel = level === 'tall' ? 'rest' : 'peek';
      } else {
        const releasedHeight = dragStartHeight - gesture.dy;
        const levels: WaterSheetLevel[] = ['peek', 'rest', 'tall'];
        nextLevel = levels.reduce((nearest, candidate) =>
          Math.abs(heightForLevel(candidate) - releasedHeight) <
          Math.abs(heightForLevel(nearest) - releasedHeight)
            ? candidate
            : nearest,
        );
      }
      onLevelChange(nextLevel);
      animateSheet(nextLevel);
    },
    onPanResponderTerminate: () => animateSheet(level),
  });

  const showConfirmToast = (error: unknown) => {
    if (isMissingSession(error)) return;
    const diagnostic = formatSupabaseDiagnostic(error);
    if (__DEV__) console.error('[water confirmation]', diagnostic, error);
    setToast('Could not confirm this water point.');
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(undefined), 2400);
  };

  useEffect(() => {
    const previousPointId = previousActivePointRef.current;
    previousActivePointRef.current = activePointId;
    if (
      activePointId &&
      previousPointId &&
      activePointId !== previousPointId &&
      measuredHeightRef.current > 0
    ) {
      onHeightChange(measuredHeightRef.current, activePointId);
    }
  }, [activePointId, onHeightChange]);

  return (
    <Animated.View
      accessibilityLabel="Nearest water points"
      onLayout={(event) => {
        const height = event.nativeEvent.layout.height;
        measuredHeightRef.current = desktop ? 0:height;
        onHeightChange(desktop ? 0:height, activePointId);
      }}
      pointerEvents="box-none"
      style={[
        styles.sheet,
        {height:desktop?tallHeight:height},
        Platform.OS === 'web' && { backgroundColor: colors.glass },
      ]}
    >
      <BlurView
        intensity={36}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        tint="light"
      />
      <Pressable disabled={desktop}
        accessibilityLabel={
          level === 'peek' ? 'Show nearest water points' : 'Resize water points sheet'
        }
        accessibilityRole="adjustable"
        onPress={() => {
          onLevelChange(level === 'peek' ? 'rest' : level === 'rest' ? 'tall' : 'rest');
        }}
        style={styles.sheetHeader}
        {...(!desktop && panResponder.panHandlers)}
      >
        {!desktop && <View style={styles.dragArea}>
          <View style={styles.dragHandle} />
        </View>}
        <View style={styles.countLine}>
          <AppText size="tiny" style={styles.count} tone="muted">
            {error
              ? error
              : sortedPoints.length === 0
                ? 'no water points mapped in this area yet.'
                : `${sortedPoints.length} ${sortedPoints.length === 1 ? 'place' : 'places'} ${
                    deviceCentered ? `within ${RADIUS_KM} km` : 'in this area'
                  }`}
          </AppText>
          {desktop ? null : level === 'tall' ? (
            <ChevronDown
              color={colors.muted}
              size={sizes.iconXs}
              strokeWidth={border.width}
            />
          ) : (
            <ChevronUp
              color={colors.muted}
              size={sizes.iconXs}
              strokeWidth={border.width}
            />
          )}
        </View>
      </Pressable>
      {level === 'tall' ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: Math.max(
                0,
                listViewportHeight - (lastRowHeight ?? collapsedRowHeight) - spacing.md,
              ),
            },
          ]}
          onContentSizeChange={scrollToActive}
          ref={scrollRef}
          snapToOffsets={rowStarts}
          showsVerticalScrollIndicator={false}
          style={[styles.scroll, Platform.OS === 'web' && webScroll]}
        >
          {visiblePoints.map((point, index) => (
            <View
              key={point.id}
              style={Platform.OS === 'web' ? webRow : undefined}
              onLayout={(event) => {
                const { height: rowHeight, y } = event.nativeEvent.layout;
                setRowLayouts((layouts) => {
                  const previous = layouts[point.id];
                  if (previous?.y === y && previous.height === rowHeight) return layouts;
                  return { ...layouts, [point.id]: { height: rowHeight, y } };
                });
              }}
            >
              <WaterRow
                expanded={point.id === activePointId}
                onAvailabilityChange={onAvailabilityChange}
                onConfirmError={showConfirmToast}
                onAskNext={() => openNextSharedPoint(point)}
                onRefresh={onRefresh}
                onToggle={() => {
                  if (point.id !== activePointId) Vibration.vibrate(10);
                  onSelect(point);
                }}
                point={point}
                separated={index > 0}
                maxExpandedHeight={openRowMaxHeight}
                onViewerAskChange={refreshPendingWaterAsks}
                viewerId={viewerId}
                viewerOpenAsk={viewerOpenAsk}
              />
            </View>
          ))}
        </ScrollView>
      ) : (
        visiblePoints.map((point, index) => (
          <WaterRow
            expanded={false}
            key={point.id}
            onAvailabilityChange={onAvailabilityChange}
            onConfirmError={showConfirmToast}
            onAskNext={() => openNextSharedPoint(point)}
            onRefresh={onRefresh}
            onToggle={() => {
              Vibration.vibrate(10);
              onSelect(point);
            }}
            point={point}
            separated={index > 0}
            maxExpandedHeight={openRowMaxHeight}
            onViewerAskChange={refreshPendingWaterAsks}
            viewerId={viewerId}
            viewerOpenAsk={viewerOpenAsk}
          />
        ))
      )}
      {toast ? (
        <View accessibilityRole="alert" style={styles.toast}>
          <AppText size="tiny" style={styles.toastText}>
            {toast}
          </AppText>
        </View>
      ) : null}
    </Animated.View>
  );
}

function WaterRow({
  expanded,
  onAvailabilityChange,
  onAskNext,
  onConfirmError,
  onRefresh,
  onToggle,
  point,
  separated,
  maxExpandedHeight,
  onViewerAskChange,
  viewerId,
  viewerOpenAsk,
}: {
  expanded: boolean;
  onAvailabilityChange: (pointId: string, state: WaterGateState) => void;
  onAskNext: () => void;
  onConfirmError: (error: unknown) => void;
  onRefresh: () => Promise<void>;
  onToggle: () => void;
  point: WaterPoint;
  separated: boolean;
  maxExpandedHeight: number;
  onViewerAskChange: () => Promise<void>;
  viewerId?: string;
  viewerOpenAsk?: {
    waterPointId: string;
    askedAt: string;
  };
}) {
  const [details] = useState(() => new Animated.Value(expanded ? 1 : 0));
  const { postingBlocked } = useAuth();
  const [asking, setAsking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expanded) {
      details.setValue(0);
      return;
    }
    const animation = Animated.timing(details, {
      delay: 60,
      duration: 180,
      toValue: 1,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [details, expanded]);

  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | undefined;
    if (!expanded || point.kind !== 'gate' || !viewerId) return;

    const refresh = async () => {
      const next = await getWaterGateState(point.id);
      if (!active) return;
      setNow(Date.now());
      onAvailabilityChange(point.id, next);
    };
    void refresh().catch((nextError: unknown) => {
      if (isMissingSession(nextError)) return;
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[water row refresh]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'Could not refresh this water point.');
    });
    void subscribeToWaterPointAvailability(point.id, () => {
      void refresh().catch((nextError: unknown) => {
        if (isMissingSession(nextError)) return;
        const diagnostic = formatSupabaseDiagnostic(nextError);
        if (__DEV__) console.error('[water row realtime]', diagnostic, nextError);
        setError(__DEV__ ? diagnostic : 'Could not refresh this water point.');
      });
    })
      .then((nextChannel) => {
        if (!nextChannel) return;
        if (active) channel = nextChannel;
        else void supabase.removeChannel(nextChannel);
      })
      .catch((nextError: unknown) => {
        if (isMissingSession(nextError)) return;
        const diagnostic = formatSupabaseDiagnostic(nextError);
        if (__DEV__) console.error('[water row subscribe]', diagnostic, nextError);
        setError(__DEV__ ? diagnostic : 'Live updates are unavailable.');
      });

    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => {
      active = false;
      clearInterval(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [expanded, onAvailabilityChange, point.id, point.kind, viewerId]);

  const askPhase = getWaterAskPhase(point.availability, now);
  const viewerHasOtherLiveAsk = Boolean(
    viewerOpenAsk &&
    viewerOpenAsk.waterPointId !== point.id &&
    new Date(viewerOpenAsk.askedAt).getTime() + waterAskWindowMs > now,
  );
  const positiveGateAnswer = askPhase === 'accepted';
  // The RPC deliberately rounds distance down. A displayed 200 m could be up to
  // 249 m away, so only a band below 200 m can safely offer confirmation.
  const closeEnough = point.distanceM < 200;
  const isOwner = !!viewerId && point.ownerId === viewerId;
  const canConfirm =
    !isOwner && closeEnough && (point.kind === 'place' || positiveGateAnswer);
  const canAsk = point.kind === 'gate' && !isOwner && askPhase === 'none';
  const host = point.ownerFirstName.trim() || 'host';
  const confirmation =
    !isOwner && point.kind === 'gate' && positiveGateAnswer
      ? `${host} said yes. She's expecting you.`
      : undefined;
  const walkMinutes = Math.max(1, Math.round(point.distanceM / 80));
  const rowLabel = `${point.name}, ${formatDistance(point.distanceM)}, ${
    point.kind === 'gate' ? `this is ${host}'s home, ask first` : `public fountain, ${formatWaterHours(point)}`
  }${expanded ? ', expanded' : ''}${expanded && confirmation ? ', ' + confirmation : ''}`;

  const stopRowPress = (event: GestureResponderEvent) => event.stopPropagation();

  const ask = async (event: GestureResponderEvent) => {
    stopRowPress(event);
    if (postingBlocked) return;
    if (!(await requireVerification('/search?waterPoint=' + encodeURIComponent(point.id)))) return;
    setAsking(true);
    setError(undefined);
    try {
      const next = await askWaterAvailability(point.id, point.distanceM);
      setNow(Date.now());
      onAvailabilityChange(point.id, next);
      await onViewerAskChange();
    } catch (nextError) {
      if (isMissingSession(nextError)) return;
      const diagnostic = formatSupabaseDiagnostic(nextError);
      if (__DEV__) console.error('[water availability ask]', diagnostic, nextError);
      setError(__DEV__ ? diagnostic : 'Could not send the ask. Try again.');
    } finally {
      setAsking(false);
    }
  };

  const askNext = (event: GestureResponderEvent) => {
    stopRowPress(event);
    onAskNext();
  };

  const confirm = async (event: GestureResponderEvent) => {
    stopRowPress(event);
    if (!viewerId) {
      router.push(signInRoute('/search?waterPoint=' + encodeURIComponent(point.id)));
      return;
    }
    setConfirming(true);
    setError(undefined);
    try {
      await confirmWaterPoint(point.id);
      await onRefresh();
    } catch (nextError) {
      onConfirmError(nextError);
    } finally {
      setConfirming(false);
    }
  };

  const directions = (event: GestureResponderEvent) => {
    stopRowPress(event);
    const url = `http://maps.apple.com/?daddr=${point.lat},${point.lng}&dirflg=w`;
    void Linking.openURL(url);
  };

  const report = (event: GestureResponderEvent) => {
    stopRowPress(event);
    router.push({
      pathname: '/report',
      params: {
        targetType: 'water_point',
        targetId: point.id,
        targetName: point.name,
        targetOwnerId: point.ownerId,
        ownerName: host,
      },
    });
  };

  return (
    <Pressable
      accessibilityLabel={rowLabel}
      accessibilityRole={expanded ? undefined : 'button'}
      accessibilityState={{ expanded }}
      onPress={onToggle}
      style={({ pressed }) => [
        styles.row,
        separated && styles.divider,
        expanded && [styles.rowExpanded, { maxHeight: maxExpandedHeight }],
        pressed && styles.pressed,
      ]}
    >
      {expanded ? (
        <Animated.View
          style={[
            styles.expandedContent,
            {
              opacity: details,
              transform: [
                {
                  translateY: details.interpolate({
                    inputRange: [0, 1],
                    outputRange: [4, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.expandedIdentity}>
            <View style={styles.thumbnail}>
              <Droplet
                color={colors.waterInk}
                fill={colors.waterSurface}
                size={sizes.iconMd}
                strokeWidth={border.width}
              />
            </View>
            <View style={styles.copy}>
              <View style={styles.nameLine}>
                <AppText size="input" style={styles.name}>
                  {point.name}
                </AppText>
                {point.verified ? (
                  <View accessibilityLabel="Verified" style={styles.verifiedLabel}>
                    <View style={styles.verifiedTick}>
                      <Check color={colors.black} size={10} strokeWidth={border.strong} />
                    </View>
                    <AppText size="tiny" tone="muted">
                      Verified
                    </AppText>
                  </View>
                ) : null}
              </View>
              <AppText size="tiny" tone="muted">
                {formatDistance(point.distanceM)} · {walkMinutes} min walk
              </AppText>
              {point.lastConfirmedAt ? (
                <AppText size="tiny" tone="muted">
                  Last confirmed {formatRelativeTime(point.lastConfirmedAt, now)}
                </AppText>
              ) : null}
              {point.confirmationCountMonth !== undefined ? (
                <AppText size="tiny" tone="muted">
                  Filled up here {point.confirmationCountMonth}{' '}
                  {point.confirmationCountMonth === 1 ? 'time' : 'times'} this month
                </AppText>
              ) : null}
              <AppText size="tiny" tone="muted">
                {point.kind === 'gate'
                  ? `this is ${host}'s home, ask first`
                  : `public fountain, no need to ask · ${formatWaterHours(point)}`}
              </AppText>
              {confirmation ? (
                <View style={styles.confirmation}>
                  <Check
                    color={colors.confirmed}
                    size={sizes.pinIcon}
                    strokeWidth={border.strong}
                  />
                  <AppText size="tiny" style={styles.confirmationText}>
                    {confirmation}
                  </AppText>
                </View>
              ) : null}
              {!isOwner && point.kind === 'gate' && askPhase === 'ringing' ? (
                <AppText size="tiny">Asking {host} now.</AppText>
              ) : null}
              {!isOwner && point.kind === 'gate' && askPhase === 'quiet' ? (
                <AppText size="tiny">
                  Quiet hours. {host} will get this as a message.
                </AppText>
              ) : null}
              {!isOwner && point.kind === 'gate' && askPhase === 'waiting' ? (
                <AppText size="tiny">
                  Open until {formatWaterAskDeadline(point.availability)}.
                </AppText>
              ) : null}
              {!isOwner && point.kind === 'gate' && askPhase === 'declined' ? (
                <AppText size="tiny">{host} can not right now.</AppText>
              ) : null}
              {!isOwner && point.kind === 'gate' && askPhase === 'expired' ? (
                <AppText size="tiny">{host} did not answer.</AppText>
              ) : null}
            </View>
          </View>

          <View style={styles.actions}>
            {point.kind === 'gate' ? (
              isOwner ? (
                <WaterAction
                  accessibilityLabel={`Walking directions to ${point.name}`}
                  label="Directions"
                  onPress={directions}
                  primary
                />
              ) : positiveGateAnswer ? (
                canConfirm ? (
                  <>
                    <WaterAction
                      accessibilityLabel={`Confirm that you got water at ${point.name}`}
                      disabled={confirming}
                      label={confirming ? 'Confirming…' : 'I got water here'}
                      onPress={confirm}
                      primary
                    />
                    <WaterAction
                      accessibilityLabel={`Walking directions to ${point.name}`}
                      label="Directions"
                      onPress={directions}
                    />
                  </>
                ) : (
                  <WaterAction
                    accessibilityLabel={`Walking directions to ${point.name}`}
                    label="Directions"
                    onPress={directions}
                    primary
                  />
                )
              ) : askPhase === 'ringing' ? (
                <WaterAction
                  accessibilityLabel={`Ringing ${host}`}
                  disabled
                  label={`Ringing ${host}…`}
                  onPress={ask}
                  primary
                  supportingText={`${getWaterAskRingSecondsLeft(point.availability, now)} seconds left`}
                />
              ) : askPhase === 'quiet' || askPhase === 'waiting' ? (
                <WaterAction
                  accessibilityLabel={`Waiting for ${host}`}
                  disabled
                  label={`Waiting for ${host}`}
                  onPress={ask}
                  primary
                />
              ) : askPhase === 'declined' || askPhase === 'expired' ? (
                <WaterAction
                  accessibilityLabel="Ask the next shared water point"
                  label="Ask the next one"
                  onPress={askNext}
                  primary
                />
              ) : viewerHasOtherLiveAsk ? (
                <WaterAction
                  accessibilityLabel="One water ask at a time"
                  disabled
                  label="One ask at a time"
                  onPress={ask}
                  primary
                />
              ) : canAsk ? (
                <WaterAction
                  accessibilityLabel={`Ask ${host} for water`}
                  disabled={postingBlocked || asking}
                  label={asking ? 'Asking…' : `Ask ${host} for water`}
                  onPress={ask}
                  primary
                />
              ) : null
            ) : canConfirm ? (
              <>
                <WaterAction
                  accessibilityLabel={`Confirm that you got water at ${point.name}`}
                  disabled={confirming}
                  label={confirming ? 'Confirming…' : 'I got water here'}
                  onPress={confirm}
                  primary
                />
                <WaterAction
                  accessibilityLabel={`Walking directions to ${point.name}`}
                  label="Directions"
                  onPress={directions}
                />
              </>
            ) : (
              <WaterAction
                accessibilityLabel={`Walking directions to ${point.name}`}
                label="Directions"
                onPress={directions}
                primary
              />
            )}
            {point.kind === 'gate' ? (
              <WaterAction
                accessibilityLabel={`Report ${point.name}`}
                label="Report"
                onPress={report}
              />
            ) : null}
          </View>
          {error ? (
            <AppText accessibilityRole="alert" size="tiny" style={styles.error}>
              {error}
            </AppText>
          ) : null}
        </Animated.View>
      ) : (
        <View style={styles.collapsed}>
          <View style={styles.thumbnail}>
            <Droplet
              color={colors.waterInk}
              fill={colors.waterSurface}
              size={sizes.iconMd}
              strokeWidth={border.width}
            />
          </View>
          <View style={styles.collapsedIdentity}>
            <AppText numberOfLines={1} size="small" style={styles.name}>
              {point.name}
            </AppText>
            <AppText size="tiny" tone="muted">
              {formatDistance(point.distanceM)}
            </AppText>
          </View>
        </View>
      )}
    </Pressable>
  );
}

function WaterAction({
  accessibilityLabel,
  disabled,
  label,
  onPress,
  primary = false,
  supportingText,
}: {
  accessibilityLabel: string;
  disabled?: boolean;
  label: string;
  onPress: (event: GestureResponderEvent) => void;
  primary?: boolean;
  supportingText?: string;
}) {
  return (
    <View style={styles.actionColumn}>
      <Pressable
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        disabled={disabled}
        onPressIn={(event) => event.stopPropagation()}
        onPress={onPress}
        style={({ pressed }) => [
          styles.action,
          primary ? styles.actionPrimary : styles.actionSecondary,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <AppText size="small">{label}</AppText>
      </Pressable>
      {supportingText ? (
        <AppText size="tiny" style={styles.actionSupporting} tone="muted">
          {supportingText}
        </AppText>
      ) : null}
    </View>
  );
}

function formatRelativeTime(value: string, now: number) {
  const elapsed = Math.max(0, now - new Date(value).getTime());
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}

// React Native Web does not implement ScrollView's snapToOffsets.
const webScroll = {
  scrollSnapType: 'y mandatory',
  scrollPaddingTop: spacing.md,
} as ViewStyle;
const webRow = { scrollSnapAlign: 'start' } as ViewStyle;

const styles = StyleSheet.create({
  sheet: {
    overflow: 'hidden',
    paddingBottom: navPadding,
    position: 'relative',
  },
  sheetHeader: { minHeight: sheetControlHeight, width: '100%' },
  dragArea: {
    alignItems: 'center',
    height: 24,
    justifyContent: 'center',
    width: '100%',
  },
  dragHandle: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    height: 4,
    width: 40,
  },
  countLine: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: 24,
    paddingBottom: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  count: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: spacing.md },
  row: {
    minHeight: collapsedRowHeight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  divider: { borderTopColor: colors.outlineVariant, borderTopWidth: border.width },
  rowExpanded: { backgroundColor: colors.surfaceLow, overflow: 'hidden' },
  collapsed: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 56,
  },
  collapsedIdentity: {
    flex: 1,
    gap: spacing.xxs,
    minWidth: 0,
  },
  expandedContent: { gap: spacing.sm },
  expandedIdentity: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm },
  thumbnail: {
    alignItems: 'center',
    backgroundColor: colors.waterSurface,
    borderRadius: radius.sm,
    flexShrink: 0,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  nameLine: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  name: { flexShrink: 1 },
  confirmation: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.xxs },
  confirmationText: { color: colors.confirmed, flex: 1 },
  verifiedLabel: { alignItems: 'center', flexDirection: 'row', gap: spacing.xxs },
  verifiedTick: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 14,
    justifyContent: 'center',
    width: 14,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  actionColumn: { flex: 1, gap: spacing.xxs, minWidth: 112 },
  action: {
    alignItems: 'center',
    borderRadius: radius.pill,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 112,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  actionSupporting: { textAlign: 'center' },
  actionPrimary: {
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderWidth: border.strong,
  },
  actionSecondary: {
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderWidth: border.width,
  },
  empty: { paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  error: { color: colors.error },
  toast: {
    alignSelf: 'center',
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    bottom: spacing.sm,
    maxWidth: '90%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    position: 'absolute',
  },
  toastText: { color: colors.surface },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.65 },
});
