import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/src/theme';

export function DecorativeMap() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg height="100%" viewBox="0 0 390 520" width="100%">
        <Rect fill={colors.mapBackground} height="520" width="390" />
        <Path d="M230 0h160v145c-54 10-97-5-133-48z" fill={colors.mapBlock} />
        <Path
          d="M0 360c82-55 142-11 215-49 63-33 104-58 175-41v118c-78-16-128 14-196 44C118 465 59 427 0 465z"
          fill={colors.subtle}
        />
        <Path
          d="M56-20l31 540M-20 97l430 74M-10 251l420 52M263-10l-9 540"
          fill="none"
          stroke={colors.white}
          strokeWidth="13"
        />
        <Path
          d="M65-20l31 540M-20 89l430 74"
          fill="none"
          stroke={colors.yellow}
          strokeWidth="5"
        />
        <Path
          d="M0 194l390 28M145 0l37 520M337 0l-14 520"
          fill="none"
          stroke={colors.mapBlock}
          strokeWidth="2"
        />
        <Circle cx="194" cy="390" fill={colors.yellow} r="16" />
        <Circle cx="194" cy="390" fill={colors.black} r="9" />
      </Svg>
    </View>
  );
}
