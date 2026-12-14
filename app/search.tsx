import { router, useLocalSearchParams } from 'expo-router';
import { Droplets, Grid2X2, List, Map, MapPin, Search } from 'lucide-react-native';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AppText,
  BottomBar,
  Chip,
  DevLocationPanel,
  EmptyState,
  ErrorState,
  LoadingState,
  LocationOffState,
  NearbyMap,
  OfflineState,
  PostCard,
  Screen,
  WaterPointSheet,
  categoryIcons,
} from '@/src/components';
import { LocationOffError } from '@/src/lib/location';
import { getNearbyPosts, nearbySampleCopy } from '@/src/lib/nearby';
import { Category, NearbyPost, WaterPoint } from '@/src/lib/types';
import { getNearbyWaterPoints } from '@/src/lib/water';
import {
  getWaterLayerEnabled,
  setWaterLayerEnabled,
  subscribeWaterLayer,
} from '@/src/lib/water-layer';
import { border, colors, layout, radius, sizes, spacing, typography } from '@/src/theme';

type ForcedState = 'empty' | 'loading' | 'offline' | 'error' | 'location-off';
const nearbyCategories = ['food', 'clothes'] as const;

export default function SearchScreen() {
  const params = useLocalSearchParams<{ state?: ForcedState; view?: 'list' | 'map' }>();
  const [posts, setPosts] = useState<NearbyPost[]>([]);
  const [waterPoints, setWaterPoints] = useState<WaterPoint[]>([]);
  const [activeWaterPoint, setActiveWaterPoint] = useState<WaterPoint>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [locationOff, setLocationOff] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [view, setView] = useState<'list' | 'map'>(
    params.view === 'map' ? 'map' : 'list',
  );
  const waterLayerEnabled = useSyncExternalStore(
    subscribeWaterLayer,
    getWaterLayerEnabled,
    getWaterLayerEnabled,
  );

  const load = async () => {
    setLoading(true);
    setFailed(false);
    setLocationOff(false);
    try {
      const [nextPosts, nextWaterPoints] = await Promise.all([
        getNearbyPosts(),
        getNearbyWaterPoints(),
      ]);
      setPosts(nextPosts);
      setWaterPoints(nextWaterPoints);
    } catch (error) {
      if (error instanceof LocationOffError) setLocationOff(true);
      else setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    void Promise.all([getNearbyPosts(), getNearbyWaterPoints()])
      .then(([nextPosts, nextWaterPoints]) => {
        if (!mounted) return;
        setPosts(nextPosts);
        setWaterPoints(nextWaterPoints);
      })
      .catch((error: unknown) => {
        if (!mounted) return;
        if (error instanceof LocationOffError) setLocationOff(true);
        else setFailed(true);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(
    () =>
      posts.filter((post) => {
        const query = search.trim().toLowerCase();
        return (
          (!category || post.category === category) &&
          (!query || `${post.title} ${post.firstName}`.toLowerCase().includes(query))
        );
      }),
    [category, posts, search],
  );

  const forced = params.state;
  const showLoading = forced === 'loading' || (!forced && loading);
  const showLocationOff =
    forced === 'location-off' || (!forced && !loading && locationOff);
  const showResults = !forced && !loading && !failed && !locationOff;
  const showWaterMap = waterLayerEnabled && waterPoints.length > 0;
  const showEmpty =
    forced === 'empty' ||
    (showResults && filtered.length === 0 && !(view === 'map' && showWaterMap));

  return (
    <Screen>
      <View style={styles.controls}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <View style={styles.area}>
              <MapPin
                color={colors.muted}
                size={sizes.iconXs}
                strokeWidth={border.width}
              />
              <AppText size="small" tone="muted">
                {nearbySampleCopy.area}
              </AppText>
            </View>
            <AppText size="display">Near you</AppText>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel="Show map"
              onPress={() => setView((current) => (current === 'map' ? 'list' : 'map'))}
              style={[styles.mapButton, view === 'map' && styles.mapButtonActive]}
            >
              {view === 'map' ? (
                <List color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
              ) : (
                <Map color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
              )}
            </Pressable>
            {view === 'map' ? (
              <Pressable
                accessibilityLabel="Toggle Water layer"
                accessibilityState={{ checked: waterLayerEnabled }}
                onPress={() => {
                  setActiveWaterPoint(undefined);
                  setWaterLayerEnabled(!waterLayerEnabled);
                }}
                style={[
                  styles.waterToggle,
                  waterLayerEnabled && styles.waterToggleActive,
                ]}
              >
                <Droplets
                  color={waterLayerEnabled ? colors.waterInk : colors.black}
                  size={sizes.iconXs}
                  strokeWidth={border.width}
                />
                <AppText size="tiny" tone={waterLayerEnabled ? 'default' : 'muted'}>
                  Water
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </View>
        <View style={styles.searchBox}>
          <Search color={colors.muted} size={sizes.iconMd} strokeWidth={border.width} />
          <TextInput
            onChangeText={setSearch}
            placeholder={nearbySampleCopy.searchPlaceholder}
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
            value={search}
          />
        </View>
        <ScrollView
          contentContainerStyle={styles.chips}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
        >
          <Chip
            icon={Grid2X2}
            label="All"
            onPress={() => setCategory(null)}
            selected={category === null}
            strongSelected
          />
          {nearbyCategories.map((item) => (
            <Chip
              icon={categoryIcons[item]}
              key={item}
              label={item.charAt(0).toUpperCase() + item.slice(1)}
              onPress={() => setCategory(item)}
              selected={category === item}
              strongSelected
            />
          ))}
        </ScrollView>
        <DevLocationPanel onChange={() => void load()} />
      </View>
      <View style={styles.results}>
        {showLoading ? <LoadingState /> : null}
        {forced === 'offline' ? <OfflineState onAction={() => void load()} /> : null}
        {forced === 'error' || (!forced && failed) ? (
          <ErrorState onAction={() => void load()} />
        ) : null}
        {showLocationOff ? <LocationOffState onAction={() => void load()} /> : null}
        {showEmpty ? (
          <EmptyState onAction={() => router.replace('/post')} />
        ) : null}
        {showResults && view === 'map' && (filtered.length > 0 || showWaterMap) ? (
          <NearbyMap
            onOpenWaterPoint={setActiveWaterPoint}
            posts={filtered}
            waterLayerEnabled={waterLayerEnabled}
            waterPoints={waterPoints}
          />
        ) : null}
        {showResults && filtered.length > 0 && view === 'list' ? (
          <ScrollView
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
          >
            {filtered.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </ScrollView>
        ) : null}
      </View>
      <BottomBar active="search" />
      <WaterPointSheet
        onClose={() => setActiveWaterPoint(undefined)}
        point={activeWaterPoint}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { backgroundColor: colors.surface, zIndex: 2 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: spacing.sm,
    paddingTop: 20,
  },
  headerCopy: { flex: 1 },
  headerActions: { alignItems: 'center', gap: spacing.xs },
  area: { alignItems: 'center', flexDirection: 'row', gap: spacing.xxs },
  mapButton: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  mapButtonActive: { backgroundColor: colors.yellow },
  waterToggle: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xxs,
    minHeight: 32,
    paddingHorizontal: spacing.sm,
  },
  waterToggleActive: { backgroundColor: colors.waterSurface },
  searchBox: {
    alignItems: 'center',
    borderColor: colors.outlineVariant,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    height: 48,
    marginHorizontal: 20,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    color: colors.black,
    flex: 1,
    fontFamily: typography.family,
    fontSize: typography.body,
    height: layout.full,
  },
  chipScroll: { flexGrow: 0, height: sizes.categoryChip, marginTop: spacing.sm },
  chips: {
    alignItems: 'center',
    gap: spacing.xs,
    height: sizes.categoryChip,
    paddingHorizontal: 20,
  },
  results: { flex: 1 },
  list: {
    gap: 14,
    padding: 20,
    paddingBottom: sizes.bottomBarClearance,
    paddingTop: spacing.sm,
  },
});
