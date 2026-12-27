/* eslint-disable @typescript-eslint/no-require-imports -- platform-specific module isolation keeps expo-maps out of the web bundle */
import { Platform } from 'react-native';

export type { NearbyMapHandle } from './NearbyMap';

const implementation =
  Platform.OS === 'web'
    ? require('./NearbyMap.web').NearbyMap
    : require('./NearbyMap').NearbyMap;

export const NearbyMap = implementation as typeof import('./NearbyMap').NearbyMap;
