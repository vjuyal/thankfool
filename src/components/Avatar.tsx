import { Check } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes } from '@/src/theme';

type AvatarProps = {
  firstName?: string;
  photoUrl?: string;
  verified?: boolean;
  size?: 'small' | 'medium' | 'large' | number;
};

export function Avatar({ firstName, photoUrl, verified, size = 'medium' }: AvatarProps) {
  const dimension = typeof size === 'number' ? size : size === 'small' ? sizes.avatarSm : size === 'large' ? 88 : sizes.avatarMd;
  const badgeSize = Math.round(dimension * 0.35);
  // The badge centre sits on the circular rim, halfway between right and bottom.
  const inset = (dimension / 2) * (1 - Math.SQRT1_2) - badgeSize / 2 - border.strong;
  return (
    <View style={[styles.avatar, { height: dimension, width: dimension }]}>
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={styles.photo} />
      ) : (
        <AppText size={size === 'small' ? 'small' : size === 'large' ? 'title' : 'heading'}>
          {firstName?.trim().charAt(0) || '?'}
        </AppText>
      )}
      {verified ? (
        <View accessibilityLabel="Tick badge" style={[styles.badge, { height: badgeSize, width: badgeSize, right: inset, bottom: inset }]}>
          <Check color={colors.white} size={Math.round(badgeSize * 0.62)} strokeWidth={border.strong} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    justifyContent: 'center',
    overflow: 'visible',
  },
  photo: { borderRadius: radius.pill, height: '100%', width: '100%' },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.verified,
    borderColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: border.strong,
    justifyContent: 'center',
    position: 'absolute',
  },
});
