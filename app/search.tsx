import { requestPermissionsAsync } from 'expo-maps';
import { router, useLocalSearchParams } from 'expo-router';
import { Grid2X2, List, Map, MapPin, Search } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AppText,
  BottomBar,
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  LocationOffState,
  NearbyMap,
  OfflineState,
  PostCard,
  Screen,
  categoryIcons,
} from '@/src/components';
import { getNearbyPosts, nearbySampleCopy } from '@/src/lib/nearby';
import { categories, Category, NearbyPost } from '@/src/lib/types';
import { border, colors, layout, radius, sizes, spacing, typography } from '@/src/theme';

type ForcedState = 'empty' | 'loading' | 'offline' | 'error' | 'location-off';

export default function SearchScreen() {
  const params = useLocalSearchParams<{ state?: ForcedState }>();
  const [posts, setPosts] = useState<NearbyPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [view, setView] = useState<'list' | 'map'>('list');

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      setPosts(await getNearbyPosts());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    void getNearbyPosts()
      .then((next) => {
        if (mounted) setPosts(next);
      })
      .catch(() => {
        if (mounted) setFailed(true);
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

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <View style={styles.area}>
            <MapPin color={colors.muted} size={sizes.iconXs} strokeWidth={border.width} />
            <AppText size="small" tone="muted">
              {nearbySampleCopy.area}
            </AppText>
          </View>
          <AppText size="display">Near you</AppText>
        </View>
        <Pressable
          accessibilityLabel="Show map"
          onPress={() => setView((current) => (current === 'map' ? 'list' : 'map'))}
          style={styles.mapButton}
        >
          <Map color={colors.black} size={sizes.iconMd} strokeWidth={border.width} />
        </Pressable>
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
        />
        {categories.map((item) => (
          <Chip
            icon={categoryIcons[item]}
            key={item}
            label={item.charAt(0).toUpperCase() + item.slice(1)}
            onPress={() => setCategory(item)}
            selected={category === item}
          />
        ))}
      </ScrollView>
      <View style={styles.viewRow}>
        <Chip
          icon={List}
          label="List"
          onPress={() => setView('list')}
          selected={view === 'list'}
        />
        <Chip
          icon={Map}
          label="Map"
          onPress={() => setView('map')}
          selected={view === 'map'}
        />
      </View>
      <View style={styles.results}>
        {showLoading ? <LoadingState /> : null}
        {forced === 'offline' ? <OfflineState onAction={() => void load()} /> : null}
        {forced === 'error' || (!forced && failed) ? (
          <ErrorState onAction={() => void load()} />
        ) : null}
        {forced === 'location-off' ? (
          <LocationOffState
            onAction={() => {
              void requestPermissionsAsync().then((permission) => {
                if (permission.granted) router.replace('/search');
              });
            }}
          />
        ) : null}
        {forced === 'empty' ||
        (!forced && !loading && !failed && filtered.length === 0) ? (
          <EmptyState />
        ) : null}
        {!forced && !loading && !failed && filtered.length > 0 && view === 'map' ? (
          <NearbyMap posts={filtered} />
        ) : null}
        {!forced && !loading && !failed && filtered.length > 0 && view === 'list' ? (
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  headerCopy: { flex: 1 },
  area: { alignItems: 'center', flexDirection: 'row', gap: spacing.xxs },
  mapButton: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    height: sizes.mapToggle,
    justifyContent: 'center',
    width: sizes.mapToggle,
  },
  searchBox: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    height: sizes.input,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    color: colors.black,
    flex: 1,
    fontFamily: typography.family,
    fontSize: typography.body,
    height: layout.full,
  },
  chipScroll: { flexGrow: 0, height: sizes.categoryChip, marginTop: spacing.lg },
  chips: {
    alignItems: 'center',
    gap: spacing.xs,
    height: sizes.categoryChip,
    paddingHorizontal: spacing.lg,
  },
  viewRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  results: { flex: 1 },
  list: {
    gap: spacing.sm,
    padding: spacing.lg,
    paddingBottom: sizes.bottomBarClearance,
    paddingTop: spacing.sm,
  },
});
