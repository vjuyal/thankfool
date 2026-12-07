import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type AvatarProps = { firstName?: string; verified?: boolean; size?: 'small' | 'medium' };

export function Avatar({ firstName = 'You', verified, size = 'medium' }: AvatarProps) {
  const dimension = size === 'small' ? sizes.avatarSm : sizes.avatarMd;
  return (
    <View style={[styles.avatar, { height: dimension, width: dimension }]}>
      <AppText size={size === 'small' ? 'small' : 'heading'}>
        {firstName.charAt(0)}
      </AppText>
      {verified ? (
        <View accessibilityLabel="Tick badge" style={styles.badge}>
          <Check color={colors.white} size={sizes.iconXs} strokeWidth={border.width} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    justifyContent: 'center',
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.black,
    borderColor: colors.white,
    borderRadius: radius.pill,
    borderWidth: border.width,
    bottom: -spacing.xxs,
    height: sizes.iconMd,
    justifyContent: 'center',
    position: 'absolute',
    right: -spacing.xxs,
    width: sizes.iconMd,
  },
});
