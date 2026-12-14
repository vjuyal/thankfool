import * as Location from 'expo-location';

import { getDevLocationOverride } from './dev-location';

export type CoarsePosition = {
  lat: number;
  lng: number;
};

export class LocationOffError extends Error {
  constructor() {
    super('Foreground location permission is required for Nearby.');
    this.name = 'LocationOffError';
  }
}

let cachedPosition: CoarsePosition | undefined;
let pendingPosition: Promise<CoarsePosition> | undefined;

export function getSessionPosition(): Promise<CoarsePosition> {
  const devOverride = getDevLocationOverride();
  if (devOverride) return Promise.resolve(devOverride);
  if (cachedPosition) return Promise.resolve(cachedPosition);
  if (pendingPosition) return pendingPosition;

  pendingPosition = (async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) throw new LocationOffError();

    try {
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      cachedPosition = {
        // About 100 m of precision: enough for a 3 km browse radius, not an exact point.
        lat: Number(position.coords.latitude.toFixed(3)),
        lng: Number(position.coords.longitude.toFixed(3)),
      };
      return cachedPosition;
    } catch {
      throw new LocationOffError();
    }
  })().finally(() => {
    pendingPosition = undefined;
  });

  return pendingPosition;
}
