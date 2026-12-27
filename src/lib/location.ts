import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { getDevLocationOverride } from './dev-location';

export type CoarsePosition = {
  lat: number;
  lng: number;
};

export type ForegroundLocationStatus = 'granted' | 'undetermined' | 'denied';

export class LocationOffError extends Error {
  constructor() {
    super('Foreground location permission is required for Nearby.');
    this.name = 'LocationOffError';
  }
}

let cachedPosition: CoarsePosition | undefined;
let pendingPosition: Promise<CoarsePosition> | undefined;

export async function getForegroundLocationStatus(): Promise<ForegroundLocationStatus> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return 'denied';
    if (cachedPosition) return 'granted';
    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      return permission.state === 'prompt' ? 'undetermined' : permission.state;
    } catch {
      return 'undetermined';
    }
  }
  const permission = await Location.getForegroundPermissionsAsync();
  if (permission.granted) return 'granted';
  return permission.status === Location.PermissionStatus.UNDETERMINED
    ? 'undetermined'
    : 'denied';
}

export async function requestForegroundLocation(): Promise<boolean> {
  if (Platform.OS === 'web') {
    clearSessionPosition();
    await getSessionPosition();
    return true;
  }
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return false;
  clearSessionPosition();
  await getSessionPosition();
  return true;
}

export function clearSessionPosition() {
  cachedPosition = undefined;
}

export function getSessionPosition(): Promise<CoarsePosition> {
  const devOverride = getDevLocationOverride();
  if (devOverride) return Promise.resolve(devOverride);
  if (cachedPosition) return Promise.resolve(cachedPosition);
  if (pendingPosition) return pendingPosition;

  pendingPosition = (async () => {
    if (Platform.OS !== 'web') {
      const permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted) throw new LocationOffError();
    }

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
