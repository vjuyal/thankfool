/* eslint-disable @typescript-eslint/no-require-imports -- keeps expo-maps out of the web bundle */
import { Platform } from 'react-native';

const implementation =
  Platform.OS === 'web'
    ? require('./WaterPointPickerMap.web').WaterPointPickerMap
    : require('./WaterPointPickerMap.native').WaterPointPickerMap;

export const WaterPointPickerMap =
  implementation as typeof import('./WaterPointPickerMap.native').WaterPointPickerMap;
