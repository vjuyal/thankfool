import { LucideIcon } from 'lucide-react-native';
import {
  Image,
  ImageSourcePropType,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

import { AppText } from './AppText';

import { border, colors, radius, sizes, spacing } from '@/src/theme';

type PinChipProps = {
  icon: LucideIcon;
  label: string;
  inverted?: boolean;
  style?: StyleProp<ViewStyle>;
  image?: ImageSourcePropType;
  detail?: string;
};

export function PinChip({
  icon: Icon,
  label,
  inverted,
  style,
  image,
  detail,
}: PinChipProps) {
  return (
    <View style={[styles.chip, inverted && styles.inverted, style]}>
      {image ? (
        // PLACEHOLDER: replace with real photo
        <Image source={image} style={styles.image} />
      ) : (
        <Icon
          color={inverted ? colors.yellow : colors.black}
          size={sizes.iconSm}
          strokeWidth={border.width}
        />
      )}
      <View>
        <AppText numberOfLines={1} size="small" tone={inverted ? 'yellow' : 'default'}>
          {label}
        </AppText>
        {detail ? (
          <AppText numberOfLines={1} size="tiny" tone="muted">
            {detail}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    minHeight: sizes.pinChip,
    paddingHorizontal: spacing.xs,
    position: 'absolute',
    zIndex: 1,
  },
  inverted: { backgroundColor: colors.black },
  image: {
    borderRadius: radius.pill,
    height: sizes.welcomeThumbnail,
    width: sizes.welcomeThumbnail,
  },
});
