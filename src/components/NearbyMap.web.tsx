import { router } from 'expo-router';
import { LocateFixed } from 'lucide-react-native';
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';

import { useLeaflet } from './useLeaflet.web';

import { formatDistance } from '@/src/lib/format';
import type { CoarsePosition } from '@/src/lib/location';
import { RADIUS_KM } from '@/src/lib/nearby';
import type { NearbyPost, WaterPoint } from '@/src/lib/types';
import { colors } from '@/src/theme';

export type NearbyMapHandle = {
  focusPoint: (point: WaterPoint, bottomOcclusion: number) => void;
  pause: () => void;
  recenter: () => void;
};

type NearbyMapProps = {
  sheetHeight?: number;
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

const zoom = 14.25;

// Keep the device and nearby pins in the clear part of the map above the sheet.
function showDevice(
  map: import('leaflet').Map,
  center: CoarsePosition,
  sheetHeight: number,
) {
  const height = map.getSize().y;
  const visibleHeight = Math.max(0, height - sheetHeight);
  const target = map.project([center.lat, center.lng], zoom);
  const offset = height / 2 - visibleHeight * 0.63;
  map.setView(map.unproject(target.add([0, offset]), zoom), zoom, { animate: false });
}

// No data from the database is interpolated into the icon HTML.
function pinIcon(
  L: typeof import('leaflet'),
  tint: string,
  symbol: string,
  selected = false,
) {
  const drop =
    '<svg width="17" height="20" viewBox="0 0 17 20" aria-hidden="true"><path fill="white" d="M8.5 1 C6 5 2 9 2 12 a6.5 6.5 0 0 0 13 0 C15 9 11 5 8.5 1Z"/></svg>';
  const content = symbol === 'drop' ? drop : '<b>' + symbol + '</b>';
  return L.divIcon({
    className: 'tf-pin',
    iconSize: [33, 37],
    iconAnchor: [16, 36],
    html:
      '<span class="tf-head' +
      (selected ? ' selected' : '') +
      '" style="background:' +
      tint +
      '">' +
      content +
      '</span>',
  });
}

export const NearbyMap = forwardRef<NearbyMapHandle, NearbyMapProps>(
  function NearbyMap(props, ref) {
    const {
      center,
      active,
      waterPoints,
      posts,
      waterLayerEnabled,
      selectedWaterPointId,
      sheetHeight = 0,
    } = props;
    const { host, view, failed } = useLeaflet(center, zoom);
    // The parent creates new callbacks on each render, including during sheet animation.
    const handlers = useRef(props);
    const paused = useRef(false);
    const interacted = useRef(false);
    const programmatic = useRef(false);
    const selection = useRef<{ point: WaterPoint; height: number } | undefined>(
      undefined,
    );

    useEffect(() => {
      handlers.current = props;
      if (!props.selectedWaterPointId) selection.current = undefined;
    }, [props]);

    const focusPoint = useCallback(
      (point: WaterPoint, height: number) => {
        if (paused.current || !handlers.current.active) return;
        selection.current = { point, height };
        if (!view) return;
        const { map } = view;
        const size = map.getSize();
        const pinY = Math.max(64, size.y - height - 30);
        const pixel = map.project([point.lat, point.lng]);
        interacted.current = false;
        map.panTo(map.unproject(pixel.add([0, size.y / 2 - pinY])), { animate: false });
      },
      [view],
    );

    const recenter = useCallback(() => {
      selection.current = undefined;
      interacted.current = false;
      if (view) {
        programmatic.current = true;
        try {
          showDevice(view.map, center, sheetHeight);
        } finally {
          programmatic.current = false;
        }
      }
      handlers.current.onRecentre?.();
    }, [center, sheetHeight, view]);

    useImperativeHandle(
      ref,
      () => ({
        focusPoint,
        recenter,
        pause: () => {
          paused.current = true;
          interacted.current = false;
          selection.current = undefined;
          view?.map.stop();
        },
      }),
      [focusPoint, recenter, view],
    );

    useEffect(() => {
      paused.current = !active;
      if (!active || !view) return;
      const { map } = view;
      showDevice(map, handlers.current.center, handlers.current.sheetHeight ?? 0);
      const resize = () => {
        if (!map.getContainer().isConnected) return;
        map.invalidateSize({ pan: false });
        const pending = selection.current;
        if (pending) focusPoint(pending.point, pending.height);
      };
      const observer = new ResizeObserver(resize);
      observer.observe(map.getContainer());
      const interact = () => {
        if (paused.current || programmatic.current) return;
        selection.current = undefined;
        interacted.current = true;
        handlers.current.onMapInteraction?.();
      };
      const settle = () => {
        if (!interacted.current || paused.current) return;
        interacted.current = false;
        const size = map.getSize();
        const at = map.containerPointToLatLng([
          size.x / 2,
          (size.y - (handlers.current.sheetHeight ?? 0)) / 2,
        ]);
        handlers.current.onViewportSettled?.({ lat: at.lat, lng: at.lng });
      };
      const tap = () => {
        interact();
        settle();
      };
      map.on('dragstart zoomstart', interact).on('click', tap).on('moveend', settle);
      resize();
      return () => {
        observer.disconnect();
        map.off('dragstart zoomstart', interact).off('click', tap).off('moveend', settle);
      };
    }, [active, focusPoint, view]);

    useEffect(() => {
      if (!view || !active) return;
      const { L, map } = view;
      const pins = L.layerGroup().addTo(map);
      L.circle([center.lat, center.lng], {
        radius: RADIUS_KM * 1000,
        color: colors.outline,
        weight: 1.5,
        opacity: 0.45,
        fill: false,
        interactive: false,
      }).addTo(pins);
      L.circleMarker([center.lat, center.lng], {
        radius: 6,
        color: colors.white,
        fillColor: colors.waterInk,
        weight: 2,
        fillOpacity: 1,
        interactive: false,
      }).addTo(pins);
      const labelPin = (
        pin: import('leaflet').Marker,
        name: string,
        distance: number,
      ) => {
        const text = formatDistance(distance);
        pin.bindTooltip(text, {
          direction: 'top',
          offset: [0, -37],
          permanent: true,
          className: 'tf-distance',
        });
        const marker = pin.getElement();
        marker?.setAttribute('aria-label', name + ', ' + text);
        marker?.setAttribute('role', 'button');
      };
      if (waterLayerEnabled) {
        for (const point of waterPoints ?? []) {
          const selected = selectedWaterPointId === point.id;
          const pin = L.marker([point.lat, point.lng], {
            icon: pinIcon(
              L,
              colors.waterMarkerTint,
              point.viewerConfirmed ? '✓' : 'drop',
              selected,
            ),
            zIndexOffset: selected ? 500 : 0,
            title: point.name,
            autoPanOnFocus: false,
          })
            .on('click', () => handlers.current.onOpenWaterPoint?.(point))
            .addTo(pins);
          labelPin(pin, point.name, point.distanceM);
        }
      }
      for (const post of posts) {
        const position = post.approximateMapPoint;
        if (!position || post.distanceM == null) continue;
        const pin = L.marker([position.latitude, position.longitude], {
          icon: pinIcon(L, colors.yellow, post.kind === 'give' ? 'G' : 'N'),
          zIndexOffset: 2000,
          title: post.title,
        })
          .on('click', () =>
            router.push({ pathname: '/detail/[id]', params: { id: post.id } }),
          )
          .addTo(pins);
        labelPin(pin, post.title, post.distanceM);
      }
      return () => {
        if (map.hasLayer(pins)) pins.remove();
      };
    }, [
      active,
      center.lat,
      center.lng,
      posts,
      selectedWaterPointId,
      view,
      waterLayerEnabled,
      waterPoints,
    ]);

    return (
      <div
        className="tf-map"
        hidden={!active}
        style={{ '--sheet': sheetHeight + 'px' } as React.CSSProperties}
      >
        <div ref={host} aria-label="Nearby map" />
        <button
          type="button"
          className="tf-locate"
          aria-label="Recentre map on my location"
          onClick={recenter}
        >
          <LocateFixed size={19} color={colors.black} />
        </button>
        {failed && (
          <div className="tf-tile-error" role="status">
            Map tiles unavailable
          </div>
        )}
      </div>
    );
  },
);
