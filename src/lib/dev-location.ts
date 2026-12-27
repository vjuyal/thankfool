import { devToolsEnabled } from './dev-tools';

export type DevLocation = {
  lat: number;
  lng: number;
};

export type DevLocationState = {
  lat: string;
  lng: string;
  override?: DevLocation;
};

export const DEV_LOCATION_PRESETS = [
  {
    key: 'downtown',
    label: 'Downtown San Jose',
    location: { lat: 37.3382, lng: -121.8863 },
  },
  {
    key: 'five-km',
    label: '5 km north',
    location: { lat: 37.3832, lng: -121.8863 },
  },
] as const;

let state: DevLocationState = { lat: '', lng: '' };
const listeners = new Set<() => void>();

function publish(next: DevLocationState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeDevLocation(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDevLocationState(): DevLocationState {
  return state;
}

export function setDevLocationFields(fields: Pick<DevLocationState, 'lat' | 'lng'>) {
  if (!devToolsEnabled) return;
  publish({ ...state, ...fields });
}

export function getDevLocationOverride(): DevLocation | undefined {
  return devToolsEnabled ? state.override : undefined;
}

export function setDevLocationOverride(location: DevLocation | undefined) {
  if (!devToolsEnabled) return;
  publish(
    location
      ? { lat: String(location.lat), lng: String(location.lng), override: location }
      : { lat: '', lng: '' },
  );
}
