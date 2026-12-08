import { AppleMaps } from 'expo-maps';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';

import { NearbyPost } from '@/src/lib/types';
import { border, colors, radius, sizes, spacing } from '@/src/theme';

export function NearbyMap({ posts }: { posts: NearbyPost[] }) {
  return (
    <View style={styles.frame}>
      <AppleMaps.View
        cameraPosition={{
          coordinates: { latitude: 37.3382, longitude: -121.8863 },
          zoom: 12,
        }}
        markers={posts.map((post) => ({
          id: post.id,
          coordinates: post.approximateMapPoint,
          tintColor: colors.yellow,
          monogram: post.kind === 'give' ? 'G' : 'N',
        }))}
        properties={{ selectionEnabled: false }}
        style={styles.map}
      />
      <View pointerEvents="none" style={styles.privacyNote}>
        <AppText size="tiny">Approximate areas · never pickup spots</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderColor: colors.black,
    borderRadius: radius.lg,
    borderWidth: border.width,
    flex: 1,
    margin: spacing.md,
    marginBottom: sizes.bottomBarClearance,
    overflow: 'hidden',
  },
  map: { flex: 1 },
  privacyNote: {
    backgroundColor: colors.yellow,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    bottom: spacing.xs,
    left: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    position: 'absolute',
  },
});
