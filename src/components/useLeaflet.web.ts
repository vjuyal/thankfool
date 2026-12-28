import 'leaflet/dist/leaflet.css';
import './leaflet.web.css';

import { useLayoutEffect, useRef, useState } from 'react';

import type { CoarsePosition } from '@/src/lib/location';

type Leaflet = typeof import('leaflet');

export function useLeaflet(center: CoarsePosition | undefined, zoom: number) {
  const host = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<{L:Leaflet; map:import('leaflet').Map}>();
  const [failed, setFailed] = useState(false);
  const lat = center?.lat;
  const lng = center?.lng;
  useLayoutEffect(() => {
    if (!host.current || lat == null || lng == null) return;
    setFailed(false);
    const element = host.current;
    let disposed = false;
    let map: import('leaflet').Map | undefined;
    // Leaflet reads window at module initialization. Do this only in a browser.
    void import('leaflet')
      .then((L) => {
        if (disposed) return;
        map = L.map(element, { attributionControl: false, zoomSnap: 0.25 }).setView(
          [lat, lng],
          zoom,
        );
        L.control.attribution({ prefix: false, position: 'bottomleft' }).addTo(map);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>',
        })
          .on('tileerror', () => setFailed(true))
          .on('tileload', () => setFailed(false))
          .addTo(map);
        setView({ L, map });
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      map?.remove();
      setView(undefined);
    };
  }, [lat, lng, zoom]);
  return { host, view, failed };
}
