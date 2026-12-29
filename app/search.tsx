import { router, useLocalSearchParams } from 'expo-router';
import { Grid2X2, MapPin, Search } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, Platform, ScrollView, StyleSheet, useWindowDimensions, TextInput, View } from 'react-native';

import {
  AppText,
  BottomBar,
  Chip,
  DevLocationPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  LocationPermissionSheet,
  LocationPermissionSheetMode,
  LocationOffState,
  NearbyMap,
  NearbyMode,
  NearbyModeSwitch,
  NearestWaterStrip,
  OfflineState,
  PostCard,
  Screen,
  categoryIcons,
} from '@/src/components';
import type { NearbyMapHandle } from '@/src/components/NearbyMapPlatform';
import type { WaterSheetLevel } from '@/src/components/NearestWaterStrip';
import { useAuth } from '@/src/lib/auth';
import { nearbyCategoryFilters, NearbyCategory } from '@/src/lib/categories';
import { getDevLocationOverride } from '@/src/lib/dev-location';
import {
  clearSessionPosition,
  CoarsePosition,
  getForegroundLocationStatus,
  getSessionPosition,
  LocationOffError,
  requestForegroundLocation,
} from '@/src/lib/location';
import { describeArea } from '@/src/lib/area';
import { RADIUS_KM, getNearbyPosts, nearbySampleCopy } from '@/src/lib/nearby';
import { isMissingSession } from '@/src/lib/session';
import { NearbyPost, WaterPoint } from '@/src/lib/types';
import { getNearbyWaterPoints } from '@/src/lib/water';
import { WaterGateState, formatSupabaseDiagnostic } from '@/src/lib/water-availability';
import { border, colors, layout, radius, sizes, spacing, typography } from '@/src/theme';

type ForcedState = 'empty' | 'loading' | 'offline' | 'error' | 'location-off';
export default function SearchScreen() {
  const { session, loading } = useAuth();
  if (loading) return <LoadingState />;
  return <NearbyContent key={session?.user.id ?? 'guest'} viewerId={session?.user.id} />;
}

function NearbyContent({ viewerId }: { viewerId?: string }) {
  const params = useLocalSearchParams<{ state?: ForcedState; waterPoint?: string }>();
  const requestedPoint = useRef(params.waterPoint);
  const {width} = useWindowDimensions(); const desktop = Platform.OS==='web' && width > 900;
  const [mode, setMode] = useState<NearbyMode>('water');
  const [posts, setPosts] = useState<NearbyPost[]>([]);
  const [waterPoints, setWaterPoints] = useState<WaterPoint[]>([]);
  const [mapCenter, setMapCenter] = useState<CoarsePosition>();
  const [activeWaterPointId, setActiveWaterPointId] = useState<string>();
  const [waterSheetLevel, setWaterSheetLevel] = useState<WaterSheetLevel>('rest');
  const [waterDeviceCentered, setWaterDeviceCentered] = useState(true);
  const [waterAreaError, setWaterAreaError] = useState<string>();
  const [waterMapHeight, setWaterMapHeight] = useState(0);
  const [waterSheetMeasurement, setWaterSheetMeasurement] = useState<{
    height: number;
    pointId?: string;
  }>({ height: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [locationOff, setLocationOff] = useState(false);
  const [locationSheet, setLocationSheet] = useState<LocationPermissionSheetMode>();
  const [requestingLocation, setRequestingLocation] = useState(false);
  const [search, setSearch] = useState('');
  const [area, setArea] = useState<string>();
  const [category, setCategory] = useState<NearbyCategory | null>(null);
  const appState = useRef(AppState.currentState);
  const mapRef = useRef<NearbyMapHandle>(null);
  const waterQueryCenterRef = useRef<CoarsePosition | undefined>(undefined);
  const waterRequestRef = useRef(0);
  const waterAbortRef = useRef<AbortController | undefined>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(undefined);
    setLocationOff(false);
    try {
      const nextMapCenter = await getSessionPosition();
      // Resolved alongside the list so the label always describes the same area.
      void describeArea(nextMapCenter).then(setArea).catch(() => undefined);
      const [nextPosts, nextWaterPoints] = await Promise.all([
        getNearbyPosts(),
        getNearbyWaterPoints(nextMapCenter),
      ]);
      setPosts(nextPosts);
      setWaterPoints(nextWaterPoints);
      if (requestedPoint.current) {
        const point = nextWaterPoints.find((item) => item.id === requestedPoint.current);
        requestedPoint.current = undefined;
        if (point) {
          setActiveWaterPointId(point.id);
          setWaterSheetLevel('tall');
        }
      }
      setMapCenter(nextMapCenter);
      waterQueryCenterRef.current = nextMapCenter;
      setWaterDeviceCentered(true);
      setWaterAreaError(undefined);
      setLocationSheet(undefined);
    } catch (error) {
      if (error instanceof LocationOffError) {
        setLocationOff(true);
        setLocationSheet(
          (await getForegroundLocationStatus()) === 'undetermined'
            ? 'explainer'
            : 'denied',
        );
      } else {
        if (isMissingSession(error)) return;
        const diagnostic = formatSupabaseDiagnostic(error);
        if (__DEV__) console.error('[nearby load]', diagnostic, error);
        setLoadError(
          __DEV__ ? diagnostic : 'Could not load what is near you. Try again.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const prepareNearby = useCallback(
    async (refreshPosition = false) => {
      if (getDevLocationOverride()) {
        await load();
        return;
      }

      try {
        const status = await getForegroundLocationStatus();
        if (status === 'granted') {
          if (refreshPosition) clearSessionPosition();
          await load();
          return;
        }

        setLoading(false);
        setLoadError(undefined);
        setLocationOff(true);
        setLocationSheet(status === 'undetermined' ? 'explainer' : 'denied');
      } catch {
        setLoading(false);
        setLoadError(undefined);
        setLocationOff(true);
        setLocationSheet('denied');
      }
    },
    [load],
  );

  useEffect(() => {
    void Promise.resolve().then(() => prepareNearby());
  }, [prepareNearby]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const returnedToForeground =
        appState.current !== 'active' && nextState === 'active';
      appState.current = nextState;
      if (returnedToForeground) void prepareNearby(true);
    });
    return () => subscription.remove();
  }, [prepareNearby]);

  const requestLocation = async () => {
    setRequestingLocation(true);
    try {
      const granted = await requestForegroundLocation();
      if (granted) {
        setLocationSheet(undefined);
        await load();
      } else {
        setLocationOff(true);
        setLocationSheet('denied');
      }
    } catch {
      setLocationOff(true);
      setLocationSheet('denied');
    } finally {
      setRequestingLocation(false);
    }
  };

  const filtered = useMemo(
    () =>
      posts.filter((post) => {
        const query = search.trim().toLowerCase();
        return (
          (!category || post.category === category) &&
          (!query || `${post.title} ${post.firstName}`.toLowerCase().includes(query))
        );
      }),
    [category, posts, search],
  );

  const cancelWaterAreaRequest = useCallback(() => {
    waterRequestRef.current += 1;
    waterAbortRef.current?.abort();
    waterAbortRef.current = undefined;
  }, []);

  const fetchWaterArea = useCallback(
    async (center: CoarsePosition, deviceCentered: boolean, clearSelection = true) => {
      cancelWaterAreaRequest();
      const requestId = waterRequestRef.current;
      const controller = new AbortController();
      waterAbortRef.current = controller;
      waterQueryCenterRef.current = center;
      setWaterAreaError(undefined);
      try {
        const nextPoints = await getNearbyWaterPoints(center, controller.signal);
        if (controller.signal.aborted || requestId !== waterRequestRef.current) return;
        setWaterPoints(nextPoints);
        setWaterDeviceCentered(deviceCentered);
        if (clearSelection) setActiveWaterPointId(undefined);
      } catch (error) {
        if (controller.signal.aborted || requestId !== waterRequestRef.current) return;
        if (isMissingSession(error)) return;
        const diagnostic = formatSupabaseDiagnostic(error);
        if (__DEV__) console.error('[water area load]', diagnostic, error);
        setWaterSheetLevel('rest');
        setWaterAreaError(
          __DEV__ ? diagnostic : 'Could not load water points in this area.',
        );
      } finally {
        if (requestId === waterRequestRef.current) waterAbortRef.current = undefined;
      }
    },
    [cancelWaterAreaRequest],
  );

  const refreshWaterPoints = useCallback(async () => {
    const center = waterQueryCenterRef.current ?? (await getSessionPosition());
    await fetchWaterArea(center, waterDeviceCentered, false);
  }, [fetchWaterArea, waterDeviceCentered]);

  useEffect(() => () => cancelWaterAreaRequest(), [cancelWaterAreaRequest]);

  const updateWaterAvailability = useCallback(
    (pointId: string, availability: WaterGateState) => {
      setWaterPoints((current) =>
        current.map((point) =>
          point.id === pointId ? { ...point, availability } : point,
        ),
      );
    },
    [],
  );

  const selectWaterPoint = useCallback(
    (point: WaterPoint) => {
      // Opening the row is synchronous state. Native map selection and camera
      // movement remain effects and can never delay this interaction.
      cancelWaterAreaRequest();
      setActiveWaterPointId(point.id);
      setWaterSheetLevel('tall');
    },
    [cancelWaterAreaRequest],
  );

  const forced = params.state;
  const showLoading = forced === 'loading' || (!forced && loading);
  const showLocationOff =
    forced === 'location-off' || (!forced && !loading && locationOff);
  const forcedError =
    forced === 'error'
      ? __DEV__
        ? formatSupabaseDiagnostic(new Error('Forced Nearby error state.'))
        : 'Could not load what is near you. Try again.'
      : undefined;
  const visibleError = loadError ?? forcedError;
  const showResults =
    forced === 'empty' || (!forced && !loading && !visibleError && !locationOff);
  const visiblePosts = forced === 'empty' ? [] : filtered;
  const waterVisible = showResults && mode === 'water' && Boolean(mapCenter);
  const activeWaterPoint = waterPoints.find((point) => point.id === activeWaterPointId);

  const mapVisible = waterVisible || (desktop && showResults && Boolean(mapCenter));
  useEffect(() => {
    if (
      !waterVisible ||
      !activeWaterPoint ||
      waterSheetMeasurement.pointId !== activeWaterPoint.id
    ) {
      return;
    }
    mapRef.current?.focusPoint(activeWaterPoint, desktop ? 0 : waterSheetMeasurement.height);
  }, [activeWaterPoint, waterSheetMeasurement, waterVisible,desktop]);

  return (
    <Screen>
      <View style={styles.controls}>
        <View style={[styles.header, mode === 'water' && styles.waterHeader]}>
          <View style={styles.area}>
            <MapPin color={colors.muted} size={sizes.iconXs} strokeWidth={border.width} />
            <AppText size="small" tone="muted">
              {area ? `${area}, within ${RADIUS_KM} km` : `Within ${RADIUS_KM} km`}
            </AppText>
          </View>
          <AppText size="display">Near you</AppText>
          {mode === 'water' ? (
            <AppText tone="muted">Free drinking water nearby.</AppText>
          ) : null}
          <NearbyModeSwitch
            mode={mode}
            onChange={(nextMode) => {
              if (!desktop && nextMode === 'gives') mapRef.current?.pause();
              setActiveWaterPointId(undefined);
              setWaterSheetLevel('rest');
              setMode(nextMode);
            }}
          />
          {mode === 'gives' ? (
            <>
              <View style={styles.searchBox}>
                <Search
                  color={colors.muted}
                  size={sizes.iconMd}
                  strokeWidth={border.width}
                />
                <TextInput
                  onChangeText={setSearch}
                  placeholder={nearbySampleCopy.searchPlaceholder}
                  placeholderTextColor={colors.muted}
                  style={styles.searchInput}
                  value={search}
                />
              </View>
              <View style={styles.chips}>
                <Chip
                  icon={Grid2X2}
                  label="All"
                  onPress={() => setCategory(null)}
                  selected={category === null}
                  strongSelected
                />
                {nearbyCategoryFilters.map((item) => (
                  <Chip
                    icon={categoryIcons[item]}
                    key={item}
                    label={item.charAt(0).toUpperCase() + item.slice(1)}
                    onPress={() => setCategory(item)}
                    selected={category === item}
                    strongSelected
                  />
                ))}
              </View>
            </>
          ) : null}
        </View>
        <DevLocationPanel onChange={() => void prepareNearby()} />
      </View>
      <View style={styles.results}>
        {showLoading ? <LoadingState /> : null}
        {forced === 'offline' ? <OfflineState onAction={() => void load()} /> : null}
        {visibleError ? (
          <ErrorState detail={visibleError} onAction={() => void load()} />
        ) : null}
        {showLocationOff ? (
          <LocationOffState onAction={() => void prepareNearby()} />
        ) : null}
        {mapCenter ? (
          <View
            accessibilityElementsHidden={!mapVisible}
            importantForAccessibility={mapVisible ? 'auto' : 'no-hide-descendants'}
            pointerEvents={mapVisible ? 'auto' : 'none'}
            onLayout={(event) => setWaterMapHeight(event.nativeEvent.layout.height)}
            style={[styles.waterResults, desktop && {right:"40%"}, !mapVisible && styles.waterResultsHidden]}
          >
            <NearbyMap
              key={mapCenter.lat+","+mapCenter.lng} active={mapVisible}
              center={mapCenter}
              onMapInteraction={() => {
                if(!waterVisible) return;
                cancelWaterAreaRequest();
                setActiveWaterPointId(undefined);
                setWaterSheetLevel('peek');
              }}
              onOpenWaterPoint={selectWaterPoint}
              onRecentre={() => {
                if(!waterVisible) return;
                setActiveWaterPointId(undefined);
                void fetchWaterArea(mapCenter, true);
              }}
              onViewportSettled={(center) =>
                waterVisible && void fetchWaterArea(center, centersMatch(center, mapCenter))
              }
              posts={waterVisible ? [] : visiblePosts}
              ref={mapRef}
              selectedWaterPointId={activeWaterPointId}
              waterLayerEnabled={waterVisible}
              waterPoints={waterPoints}
              {...(Platform.OS === 'web' ? { sheetHeight: desktop ? 0 : waterSheetMeasurement.height } : {})}
            />
          </View>
        ) : null}
            {waterVisible ? (
              <View style={[styles.nearestWater,desktop && {left:"60%",top:0}]}>
                <NearestWaterStrip
                  activePointId={activeWaterPointId}
                  availableHeight={waterMapHeight}
                  deviceCentered={waterDeviceCentered}
                  error={waterAreaError}
                  desktop={desktop} level={desktop?"tall":waterSheetLevel}
                  onAvailabilityChange={updateWaterAvailability}
                  onHeightChange={(height, pointId) =>
                    setWaterSheetMeasurement((last) =>
                      last.height === height && last.pointId === pointId ? last : { height, pointId },
                    )
                  }
                  onRefresh={refreshWaterPoints}
                  onLevelChange={(nextLevel) => {
                    setWaterSheetLevel(nextLevel);
                    if (nextLevel !== 'tall') setActiveWaterPointId(undefined);
                  }}
                  onSelect={selectWaterPoint}
                  points={waterPoints}
                  viewerId={viewerId}
                />
              </View>
            ) : null}
        {showResults && mode === 'gives' ? (
          <ScrollView
            key={category ?? "all"} style={[{flex:1},desktop && {width:"40%",alignSelf:"flex-end"}]} contentContainerStyle={[styles.list, visiblePosts.length === 0 && {flexGrow:1}]}
            showsVerticalScrollIndicator={false}
          >
            {visiblePosts.length === 0 ? (
              search.trim() || category ? (
              <EmptyState title="No" highlighted="matches." detail="Try browsing all gives and needs in this area." action="Clear filters" onAction={() => {setCategory(null); setSearch('');}} />
            ) : <EmptyState title="Nothing" highlighted="nearby yet." detail="Be the first to share a give or need in this area." onAction={() => router.push('/post')} />
            ) : (
              visiblePosts.map((post) => <PostCard key={post.id} post={post} />)
            )}
          </ScrollView>
        ) : null}
      </View>
      <BottomBar active="search" />
      <LocationPermissionSheet
        mode={locationSheet}
        onClose={() => setLocationSheet(undefined)}
        onContinue={() => void requestLocation()}
        onOpenSettings={() => {
          if (Platform.OS === 'web') void requestLocation();
          else void Linking.openSettings();
        }}
        requesting={requestingLocation}
      />
    </Screen>
  );
}

function centersMatch(first: CoarsePosition, second: CoarsePosition) {
  return (
    Math.abs(first.lat - second.lat) < 0.0005 && Math.abs(first.lng - second.lng) < 0.0005
  );
}

const styles = StyleSheet.create({
  controls: { backgroundColor: colors.surface, zIndex: 2 },
  header: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  waterHeader: { paddingBottom: 0 },
  area: { alignItems: 'center', flexDirection: 'row', gap: spacing.xxs },
  searchBox: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    height: 48,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    color: colors.black,
    flex: 1,
    fontFamily: typography.family,
    fontSize: typography.body,
    height: layout.full,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  results: { flex: 1, position: 'relative' },
  waterResults: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  waterResultsHidden: { opacity: 0 },
  nearestWater: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: 2,
  },
  list: {
    gap: 14,
    padding: 20,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
  },
});
