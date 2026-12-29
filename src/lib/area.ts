import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { CoarsePosition } from './location';

// The area line above "Near you" used to be a fixed made-up neighbourhood, so
// it named a place the map was not showing. Resolve it from the position the
// list was built around, and say only what is true when it cannot be resolved.
export async function describeArea(
  position?: CoarsePosition,
): Promise<string | undefined> {
  if (!position || Platform.OS === 'web') return undefined;
  try {
    const [address] = await Location.reverseGeocodeAsync({
      latitude: position.lat,
      longitude: position.lng,
    });
    if (!address) return undefined;
    const neighbourhood = address.district || address.name;
    const city = address.city || address.subregion;
    if (neighbourhood && city && neighbourhood !== city) {
      return `${neighbourhood}, ${city}`;
    }
    return neighbourhood || city || undefined;
  } catch {
    return undefined;
  }
}
