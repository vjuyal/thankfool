let enabled = false;
const listeners = new Set<() => void>();

export function getWaterLayerEnabled() {
  return enabled;
}

export function subscribeWaterLayer(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setWaterLayerEnabled(nextEnabled: boolean) {
  enabled = nextEnabled;
  listeners.forEach((listener) => listener());
}
