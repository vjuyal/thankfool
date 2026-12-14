import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors } from '@/src/theme';

export function DecorativeMap({ showYouDot = false }: { showYouDot?: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        viewBox="0 0 390 460"
        width="100%"
      >
        <Rect fill="#F9F5EC" height="460" width="390" />
        <Path
          d="M-20 80 C 80 120, 140 60, 220 110 C 300 160, 350 90, 420 130 L 420 0 L -20 0 Z"
          fill="#E4EED8"
        />
        <Path
          d="M-10 290 C 90 250, 180 310, 280 260 C 340 230, 380 260, 410 250 L 410 380 C 320 350, 210 390, 120 350 C 50 320, 10 340, -10 350 Z"
          fill="#DCEAF2"
        />
        <Path d="M85 -10 L125 470" stroke="#FFFDF9" strokeWidth="14" />
        <Path d="M275 -10 L250 470" stroke="#FFFDF9" strokeWidth="12" />
        <Path d="M-10 175 L400 155" stroke="#FFFDF9" strokeWidth="12" />
        <Path d="M-10 355 L400 325" stroke="#FFFDF9" strokeWidth="10" />
        <Path d="M120 -10 L145 470" stroke="#FFF0BD" strokeWidth="4" />
        {showYouDot ? (
          <>
            <Circle cx="179" cy="285" fill="#FFF0BD" r="18" />
            <Circle
              cx="179"
              cy="285"
              fill={colors.softYellow}
              r="8"
              stroke={colors.black}
              strokeWidth="2"
            />
          </>
        ) : null}
      </Svg>
    </View>
  );
}
