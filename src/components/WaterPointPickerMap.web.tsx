import { Droplet } from 'lucide-react-native';
import { useEffect, useState } from 'react';

import { useLeaflet } from './useLeaflet.web';

import type { CoarsePosition } from '@/src/lib/location';
import { colors } from '@/src/theme';

type WaterPointPickerMapProps = {
  onChange: (position: CoarsePosition) => void;
  position?: CoarsePosition;
};

// Moving the centre changes the pin. An unlocated picker begins at world scale.
const world = { lat: 0, lng: 0 };

export function WaterPointPickerMap({ position, onChange }: WaterPointPickerMapProps) {
  const [initial] = useState(position);
  const { host, view, failed } = useLeaflet(initial ?? world, initial ? 17 : 1);
  useEffect(() => {
    if (!view) return;
    const { map } = view;
    const moved = () => {
      const at = map.getCenter();
      onChange({ lat: at.lat, lng: at.lng });
    };
    const choose = (event: import('leaflet').LeafletMouseEvent) => {
      map.setView(event.latlng, Math.max(16, map.getZoom()));
    };
    map.on('moveend', moved).on('click', choose);
    return () => {
      map.off('moveend', moved).off('click', choose);
    };
  }, [view, onChange]);
  useEffect(() => {
    if (!view || !position) return;
    const center = view.map.getCenter();
    if (center.lat !== position.lat || center.lng !== position.lng) {
      view.map.setView([position.lat, position.lng], Math.max(16,view.map.getZoom()), { animate: false });
    }
  }, [view, position]);
  return (
    <div
      className="tf-map"
      style={{ height: 190, flex: 'none', overflow: 'hidden', borderRadius: 16 }}
    >
      <div ref={host} aria-label="Move the map to place the water point" />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          display: 'grid',
          placeItems: 'center',
          zIndex: 999,
        }}
      >
        <Droplet color={colors.black} fill={colors.white} size={36} />
      </div>
      {failed && (
        <div role="status" className="tf-tile-error">
          Map tiles unavailable
        </div>
      )}
    </div>
  );
}
