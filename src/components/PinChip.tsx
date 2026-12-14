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
  featured?: boolean;
  style?: StyleProp<ViewStyle>;
  image?: ImageSourcePropType;
  detail?: string;
};

export function PinChip({
  icon: Icon,
  label,
  featured,
  style,
  image,
  detail,
}: PinChipProps) {
  return (
    <View
      style={[
        styles.chip,
        !detail && !image && styles.single,
        featured && styles.featured,
        style,
      ]}
    >
      {image ? (
        <Image source={image} style={styles.image} />
      ) : (
        <Icon
          color={colors.black}
          size={sizes.iconSm}
          strokeWidth={border.width}
        />
      )}
      <View>
        <AppText numberOfLines={1} size="small">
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
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: sizes.pinChip,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    position: 'absolute',
    zIndex: 3,
  },
  featured: {
    backgroundColor: colors.softYellow,
    borderColor: colors.black,
    borderWidth: border.width,
  },
  single: { minHeight: 30, paddingVertical: 6 },
  image: {
    borderRadius: radius.pill,
    height: 32,
    marginLeft: -spacing.xs,
    width: 32,
  },
});
