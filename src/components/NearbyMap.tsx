import { router } from 'expo-router';
import {
  CalendarDays,
  Droplets,
  LucideIcon,
  MapPin,
  Shirt,
  Utensils,
  Users,
} from 'lucide-react-native';
import { Fragment, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { AppText } from './AppText';
import { PinChip } from './PinChip';

import { formatDistance } from '@/src/lib/format';
import { NearbyPost, WaterPoint } from '@/src/lib/types';
import { formatWaterHours } from '@/src/lib/water';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

const pinLayouts = [
  { left: 20, top: 48 },
  { right: 20, top: 56 },
  { right: 24, top: 144 },
  { left: 24, top: 240 },
] as const;

const icons: Record<NearbyPost['category'], LucideIcon> = {
  food: Utensils,
  water: Droplets,
  clothes: Shirt,
  events: CalendarDays,
  company: Users,
};

function mapLabel(post: NearbyPost) {
  if (post.category === 'food') return post.title.split(',')[0];
  if (post.category === 'water') return 'Water';
  if (post.category === 'clothes') return 'Warm jacket';
  return post.title;
}

export function NearbyMap({
  onOpenWaterPoint,
  posts,
  waterLayerEnabled = false,
  waterPoints = [],
}: {
  onOpenWaterPoint?: (point: WaterPoint) => void;
  posts: NearbyPost[];
  waterLayerEnabled?: boolean;
  waterPoints?: WaterPoint[];
}) {
  const selected = posts[0];
  const selectedDistance = selected ? formatDistance(selected.distanceM) : undefined;
  const [selectedWaterPointId, setSelectedWaterPointId] = useState<string>();

  return (
    <View style={styles.map}>
      <Svg
        height="100%"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
        viewBox="0 0 390 540"
        width="100%"
      >
        <Rect fill="#F4EFE4" height="540" width="390" />
        <Path d="M 190 0 C 225 55, 300 45, 390 88 L 390 0 Z" fill="#E4EEDB" />
        <Path
          d="M 0 265 Q 145 230 255 275 T 390 250 L 390 315 Q 250 345 130 305 T 0 330 Z"
          fill="#DFECF0"
        />
        <Rect fill="#E4EEDB" height="58" rx="12" width="76" x="26" y="110" />
        <Line stroke="#FFFDF9" strokeWidth="12" x1="92" x2="116" y1="0" y2="540" />
        <Line stroke="#FFFDF9" strokeWidth="10" x1="274" x2="258" y1="0" y2="540" />
        <Line stroke="#FFE794" strokeWidth="8" x1="0" x2="390" y1="98" y2="82" />
        <Line stroke="#FFFDF9" strokeWidth="12" x1="0" x2="390" y1="205" y2="225" />
        <Line stroke="#FFE794" strokeWidth="4" x1="104" x2="128" y1="0" y2="540" />
        <Circle
          cx="185"
          cy="185"
          fill="none"
          r="118"
          stroke={colors.outline}
          strokeDasharray="5 5"
          strokeWidth="1.5"
        />
      </Svg>
      <View style={styles.youHalo}>
        <View style={styles.youDot} />
      </View>
      {waterLayerEnabled
        ? waterPoints.map((point) => {
            const selectedWaterPoint = point.id === selectedWaterPointId;
            return (
              <Fragment key={point.id}>
                <Pressable
                  accessibilityLabel={`Select ${point.name}`}
                  onPress={() => setSelectedWaterPointId(point.id)}
                  style={[
                    styles.waterPin,
                    { left: point.mapX - 15, top: point.mapY - 15 },
                  ]}
                >
                  <Droplets
                    color={colors.black}
                    size={sizes.iconSm}
                    strokeWidth={border.width}
                  />
                </Pressable>
                {selectedWaterPoint ? (
                  <Pressable
                    accessibilityLabel={`Open ${point.name}`}
                    onPress={() => onOpenWaterPoint?.(point)}
                    style={[
                      styles.waterLabel,
                      {
                        left: Math.max(12, Math.min(168, point.mapX - 105)),
                        top: Math.max(8, point.mapY - 82),
                      },
                    ]}
                  >
                    <View style={styles.waterTile}>
                      <Droplets
                        color={colors.waterInk}
                        size={sizes.iconSm}
                        strokeWidth={border.width}
                      />
                    </View>
                    <View style={styles.waterLabelCopy}>
                      <AppText numberOfLines={1} size="small">{point.name}</AppText>
                      <AppText numberOfLines={1} size="tiny" tone="muted">
                        {formatWaterHours(point)}
                      </AppText>
                    </View>
                  </Pressable>
                ) : null}
              </Fragment>
            );
          })
        : null}
      {posts.slice(0, 4).map((post, index) => {
        const Icon = icons[post.category];
        const distance = formatDistance(post.distanceM);
        return (
          <PinChip
            detail={distance}
            featured={index === 0}
            icon={Icon}
            image={post.photoUrl ? { uri: post.photoUrl } : undefined}
            key={post.id}
            label={mapLabel(post)}
            style={pinLayouts[index]}
          />
        );
      })}
      {selected ? (
        <Pressable
          onPress={() =>
            router.push({ pathname: '/detail/[id]', params: { id: selected.id } })
          }
          style={styles.peek}
        >
          {selected.photoUrl ? (
            <Image source={{ uri: selected.photoUrl }} style={styles.peekImage} />
          ) : (
            <View style={[styles.peekImage, styles.peekFallback]}>
              {(() => {
                const SelectedIcon = icons[selected.category];
                return (
                  <SelectedIcon
                    color={colors.black}
                    size={sizes.iconLg}
                    strokeWidth={border.width}
                  />
                );
              })()}
            </View>
          )}
          <View style={styles.peekCopy}>
            <AppText numberOfLines={1} size="input">
              {selected.title}
            </AppText>
            <AppText numberOfLines={1}>
              {selected.firstName}
              {` · ${selectedDistance}`} · {selected.detail}
            </AppText>
          </View>
          <MapPin color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, minHeight: 520, overflow: 'hidden', position: 'relative' },
  youHalo: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    borderRadius: radius.pill,
    height: 36,
    justifyContent: 'center',
    left: 176,
    opacity: 0.75,
    position: 'absolute',
    top: 176,
    width: 36,
  },
  youDot: {
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    height: 18,
    width: 18,
  },
  waterPin: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 30,
    justifyContent: 'center',
    position: 'absolute',
    width: 30,
    zIndex: 0,
  },
  waterLabel: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    maxWidth: 210,
    minHeight: 52,
    padding: spacing.xs,
    position: 'absolute',
    width: 210,
    zIndex: 2,
  },
  waterTile: {
    alignItems: 'center',
    backgroundColor: colors.waterSurface,
    borderRadius: radius.md,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  waterLabelCopy: { flex: 1 },
  peek: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.outlineVariant,
    borderRadius: radius.lg,
    borderWidth: border.width,
    bottom: sizes.bottomBarClearance,
    flexDirection: 'row',
    gap: spacing.sm,
    left: 20,
    padding: spacing.sm,
    position: 'absolute',
    right: 20,
  },
  peekImage: {
    borderColor: colors.outlineVariant,
    borderRadius: radius.md,
    borderWidth: border.width,
    height: 60,
    width: 60,
  },
  peekFallback: {
    alignItems: 'center',
    backgroundColor: colors.softYellow,
    justifyContent: 'center',
  },
  peekCopy: { flex: 1 },
});
