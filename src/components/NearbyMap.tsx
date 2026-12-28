import { AppleMaps, CameraMoveEvent } from 'expo-maps';
import { LocateFixed } from 'lucide-react-native';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { CoarsePosition } from '@/src/lib/location';
import { NearbyPost, WaterPoint } from '@/src/lib/types';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

const waterMarkerPrefix = 'water:';
const mapZoom = 15;
const selectedPinHalfHeight = 18;
const selectedPinTopInset = 24;

type PendingFocus = {
  bottomOcclusion: number;
  point: WaterPoint;
};

type FocusDiagnostic = PendingFocus & {
  cameraTarget: { latitude: number; longitude: number };
  desiredPinCenterY: number;
  sheetTop: number;
};

export type NearbyMapHandle = {
  focusPoint: (point: WaterPoint, bottomOcclusion: number) => void;
  pause: () => void;
  recenter: () => void;
};

type NearbyMapProps = {
  active: boolean;
  center: CoarsePosition;
  onMapInteraction?: () => void;
  onOpenWaterPoint?: (point: WaterPoint) => void;
  onRecentre?: () => void;
  onViewportSettled?: (center: CoarsePosition) => void;
  posts: NearbyPost[];
  selectedWaterPointId?: string;
  waterLayerEnabled?: boolean;
  waterPoints?: WaterPoint[];
};

export const NearbyMap = forwardRef<NearbyMapHandle, NearbyMapProps>(function NearbyMap(
  {
    active,
    center,
    onMapInteraction,
    onOpenWaterPoint,
    onRecentre,
    onViewportSettled,
    posts,
    selectedWaterPointId,
    waterLayerEnabled = false,
    waterPoints = [],
  },
  ref,
) {
  const mapRef = useRef<AppleMaps.MapView>(null);
  const mountedRef = useRef(false);
  const readyRef = useRef(false);
  const activeRef = useRef(active);
  const lifecycleRef = useRef(0);
  const mapHeightRef = useRef(0);
  const latitudeDeltaRef = useRef(0);
  const pendingFocusRef = useRef<PendingFocus | undefined>(undefined);
  const pendingSelectionRef = useRef<string | undefined>(selectedWaterPointId);
  const focusDiagnosticRef = useRef<FocusDiagnostic | undefined>(undefined);
  const cameraDiagnosticTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const viewportTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const programmaticCameraUntilRef = useRef(0);

  const ignoreNativeFailure = useCallback((label: string, error: unknown) => {
    if (__DEV__) console.info(`[nearby map] ignored stale ${label}`, error);
  }, []);

  const runNative = useCallback(
    (label: string, call: (map: AppleMaps.MapView) => void | Promise<void>): boolean => {
      const map = mapRef.current;
      if (!mountedRef.current || !readyRef.current || !activeRef.current || !map) {
        return false;
      }

      const lifecycle = lifecycleRef.current;
      try {
        const result = call(map);
        void Promise.resolve(result).catch((error: unknown) => {
          if (lifecycle !== lifecycleRef.current) return;
          ignoreNativeFailure(label, error);
        });
        return true;
      } catch (error) {
        ignoreNativeFailure(label, error);
        return false;
      }
    },
    [ignoreNativeFailure],
  );

  const selectMarker = useCallback(
    (pointId?: string) =>
      runNative('marker selection', (map) => {
        const result = map.selectMarker(
          pointId ? `${waterMarkerPrefix}${pointId}` : undefined,
          { moveCamera: false, zoom: 15 },
        );
        return result as unknown as void | Promise<void>;
      }),
    [runNative],
  );

  const focusPoint = useCallback(
    (point: WaterPoint, bottomOcclusion: number) => {
      pendingFocusRef.current = { bottomOcclusion, point };
      pendingSelectionRef.current = point.id;
      const mapHeight = mapHeightRef.current;
      const sheetTop = mapHeight - bottomOcclusion;
      const desiredPinCenterY = Math.max(
        selectedPinTopInset + selectedPinHalfHeight,
        sheetTop - selectedPinTopInset - selectedPinHalfHeight,
      );
      const latitudeDelta = latitudeDeltaRef.current;
      const cameraLatitude =
        point.lat + ((desiredPinCenterY - mapHeight / 2) * latitudeDelta) / mapHeight;
      focusDiagnosticRef.current = {
        bottomOcclusion,
        cameraTarget: { latitude: cameraLatitude, longitude: point.lng },
        desiredPinCenterY,
        point,
        sheetTop,
      };
      const cameraStarted =
        mapHeight > 0 &&
        latitudeDelta > 0 &&
        runNative('camera move', (map) => {
          if (viewportTimerRef.current) {
            clearTimeout(viewportTimerRef.current);
            viewportTimerRef.current = undefined;
          }
          programmaticCameraUntilRef.current = Date.now() + 750;
          return map.setCameraPosition({
            coordinates: {
              latitude: cameraLatitude,
              longitude: point.lng,
            },
            zoom: mapZoom,
          });
        });
      const selectionStarted = selectMarker(point.id);
      if (cameraStarted && selectionStarted) {
        pendingFocusRef.current = undefined;
        pendingSelectionRef.current = undefined;
      }
    },
    [runNative, selectMarker],
  );

  const recenter = useCallback(() => {
    pendingFocusRef.current = undefined;
    pendingSelectionRef.current = undefined;
    if (viewportTimerRef.current) {
      clearTimeout(viewportTimerRef.current);
      viewportTimerRef.current = undefined;
    }
    const cameraStarted = runNative('recentre camera', (map) => {
      programmaticCameraUntilRef.current = Date.now() + 750;
      return map.setCameraPosition({
        coordinates: { latitude: center.lat, longitude: center.lng },
        zoom: 15,
      });
    });
    if (cameraStarted) {
      selectMarker();
      onRecentre?.();
    }
  }, [center.lat, center.lng, onRecentre, runNative, selectMarker]);

  const pause = useCallback(() => {
    activeRef.current = false;
    pendingFocusRef.current = undefined;
    pendingSelectionRef.current = undefined;
    lifecycleRef.current += 1;
    if (cameraDiagnosticTimerRef.current) {
      clearTimeout(cameraDiagnosticTimerRef.current);
      cameraDiagnosticTimerRef.current = undefined;
    }
    if (viewportTimerRef.current) {
      clearTimeout(viewportTimerRef.current);
      viewportTimerRef.current = undefined;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      readyRef.current = false;
      activeRef.current = false;
      pendingFocusRef.current = undefined;
      pendingSelectionRef.current = undefined;
      mapRef.current = null;
      lifecycleRef.current += 1;
      if (cameraDiagnosticTimerRef.current) {
        clearTimeout(cameraDiagnosticTimerRef.current);
        cameraDiagnosticTimerRef.current = undefined;
      }
      if (viewportTimerRef.current) {
        clearTimeout(viewportTimerRef.current);
        viewportTimerRef.current = undefined;
      }
    };
  }, []);

  useEffect(() => {
    activeRef.current = active;
    if (!active) {
      pendingFocusRef.current = undefined;
      pendingSelectionRef.current = undefined;
      lifecycleRef.current += 1;
    }
  }, [active]);

  useImperativeHandle(ref, () => ({ focusPoint, pause, recenter }), [
    focusPoint,
    pause,
    recenter,
  ]);

  useEffect(() => {
    pendingSelectionRef.current = selectedWaterPointId;
    if (!active) return;
    if (selectMarker(selectedWaterPointId)) {
      pendingSelectionRef.current = undefined;
    }
  }, [active, selectMarker, selectedWaterPointId]);

  const handleCameraMove = useCallback(
    (event: CameraMoveEvent) => {
      if (!mountedRef.current || !activeRef.current) return;
      const wasReady = readyRef.current;
      latitudeDeltaRef.current = event.latitudeDelta;
      readyRef.current = true;
      const programmatic = Date.now() < programmaticCameraUntilRef.current;
      if (wasReady && !programmatic) {
        onMapInteraction?.();
        if (viewportTimerRef.current) clearTimeout(viewportTimerRef.current);
        const lifecycle = lifecycleRef.current;
        viewportTimerRef.current = setTimeout(() => {
          if (!mountedRef.current || lifecycle !== lifecycleRef.current) return;
          const latitude = event.coordinates.latitude;
          const longitude = event.coordinates.longitude;
          if (typeof latitude === 'number' && typeof longitude === 'number') {
            onViewportSettled?.({ lat: latitude, lng: longitude });
          }
          viewportTimerRef.current = undefined;
        }, 500);
      }
      const pendingFocus = pendingFocusRef.current;
      if (pendingFocus) {
        focusPoint(pendingFocus.point, pendingFocus.bottomOcclusion);
      } else if (pendingSelectionRef.current !== undefined) {
        if (selectMarker(pendingSelectionRef.current)) {
          pendingSelectionRef.current = undefined;
        }
      }

      const diagnostic = focusDiagnosticRef.current;
      const cameraLatitude = event.coordinates.latitude;
      if (
        !__DEV__ ||
        !diagnostic ||
        typeof cameraLatitude !== 'number' ||
        event.latitudeDelta <= 0
      ) {
        return;
      }
      if (cameraDiagnosticTimerRef.current) {
        clearTimeout(cameraDiagnosticTimerRef.current);
      }
      const lifecycle = lifecycleRef.current;
      cameraDiagnosticTimerRef.current = setTimeout(() => {
        if (!mountedRef.current || lifecycle !== lifecycleRef.current) return;
        const mapHeight = mapHeightRef.current;
        const projectedPinCenterY =
          mapHeight / 2 -
          ((diagnostic.point.lat - cameraLatitude) / event.latitudeDelta) * mapHeight;
        const visibleBottom = mapHeight - diagnostic.bottomOcclusion;
        const insideVisibleArea =
          projectedPinCenterY - selectedPinHalfHeight >= 0 &&
          projectedPinCenterY + selectedPinHalfHeight <= visibleBottom;
        console.info(
          '[water map camera]',
          JSON.stringify({
            cameraTarget: diagnostic.cameraTarget,
            cameraActual: {
              latitude: cameraLatitude,
              longitude: event.coordinates.longitude,
              latitudeDelta: event.latitudeDelta,
            },
            pinCoordinates: {
              latitude: diagnostic.point.lat,
              longitude: diagnostic.point.lng,
            },
            mapHeight,
            sheetHeight: diagnostic.bottomOcclusion,
            visibleMapBottom: visibleBottom,
            desiredPinCenterY: diagnostic.desiredPinCenterY,
            projectedPinCenterY,
            insideVisibleArea,
            topClamped:
              diagnostic.desiredPinCenterY ===
              selectedPinTopInset + selectedPinHalfHeight,
          }),
        );
        focusDiagnosticRef.current = undefined;
        cameraDiagnosticTimerRef.current = undefined;
      }, 200);
    },
    [focusPoint, onMapInteraction, onViewportSettled, selectMarker],
  );

  const setMapRef = useCallback((map: AppleMaps.MapView | null) => {
    mapRef.current = map;
    readyRef.current = false;
    lifecycleRef.current += 1;
  }, []);

  if (Platform.OS !== 'ios') {
    return (
      <View style={[styles.frame, styles.unsupported]}>
        <AppText tone="muted">The live map is available in the iOS app.</AppText>
      </View>
    );
  }

  const waterMarkers: AppleMaps.Marker[] = waterLayerEnabled
    ? waterPoints.map((point) => ({
        coordinates: { latitude: point.lat, longitude: point.lng },
        id: `${waterMarkerPrefix}${point.id}`,
        title: point.name,
        systemImage: point.viewerConfirmed ? 'checkmark' : 'drop.fill',
        tintColor: colors.waterMarkerTint,
      }))
    : [];
  const giveMarkers: AppleMaps.Marker[] = posts.filter(post => post.approximateMapPoint).map((post) => ({
    coordinates: post.approximateMapPoint!,
    id: post.id,
    monogram: post.kind === 'give' ? 'G' : 'N',
    tintColor: colors.yellow,
    title: post.title,
  }));

  return (
    <View
      onLayout={(event) => {
        mapHeightRef.current = event.nativeEvent.layout.height;
        const pendingFocus = pendingFocusRef.current;
        if (pendingFocus && readyRef.current && activeRef.current) {
          focusPoint(pendingFocus.point, pendingFocus.bottomOcclusion);
        }
      }}
      style={styles.frame}
    >
      <AppleMaps.View
        cameraPosition={{
          coordinates: { latitude: center.lat, longitude: center.lng },
          zoom: mapZoom,
        }}
        markers={[...waterMarkers, ...giveMarkers]}
        onCameraMove={handleCameraMove}
        onMapClick={() => onMapInteraction?.()}
        onMarkerClick={(marker) => {
          if (!activeRef.current || !marker.id?.startsWith(waterMarkerPrefix)) {
            return;
          }
          const point = waterPoints.find(
            (candidate) => `${waterMarkerPrefix}${candidate.id}` === marker.id,
          );
          if (point) onOpenWaterPoint?.(point);
        }}
        properties={{
          elevation: AppleMaps.MapStyleElevation.FLAT,
          emphasis: 'MUTED' as AppleMaps.MapProperties['emphasis'],
          isMyLocationEnabled: true,
          isTrafficEnabled: false,
          mapType: AppleMaps.MapType.STANDARD,
          pointsOfInterest: { including: [] },
          selectionEnabled: true,
        }}
        ref={setMapRef}
        style={styles.map}
        uiSettings={{
          compassEnabled: false,
          myLocationButtonEnabled: false,
          scaleBarEnabled: false,
          togglePitchEnabled: false,
        }}
      />
      <Pressable
        accessibilityLabel="Recentre map on my location"
        accessibilityRole="button"
        onPress={recenter}
        style={({ pressed }) => [styles.recentre, pressed && styles.pressed]}
      >
        <LocateFixed
          color={colors.black}
          size={sizes.iconSm}
          strokeWidth={border.strong}
        />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  frame: { flex: 1, overflow: 'hidden' },
  map: { flex: 1 },
  recentre: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 40,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.md,
    top: spacing.md,
    width: 40,
  },
  unsupported: { alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.65 },
});
