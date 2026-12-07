import { requestPermissionsAsync } from 'expo-maps';
import { router, useLocalSearchParams } from 'expo-router';
import { List, Map, Search } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AppText,
  Avatar,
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
import { getNearbyPosts } from '@/src/lib/nearby';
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
      .then((nextPosts) => {
        if (mounted) setPosts(nextPosts);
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
        const matchesCategory = category ? post.category === category : true;
        const query = search.trim().toLowerCase();
        const matchesSearch = query
          ? `${post.title} ${post.firstName}`.toLowerCase().includes(query)
          : true;
        return matchesCategory && matchesSearch;
      }),
    [category, posts, search],
  );

  const forced = params.state;
  const showLoading = forced === 'loading' || (!forced && loading);

  return (
    <Screen>
      <View style={styles.header}>
        <View>
          <AppText size="heading">Nearby</AppText>
          <AppText size="small">Things and friendly asks</AppText>
        </View>
        <Avatar size="small" verified={false} />
      </View>
      <View style={styles.searchBox}>
        <Search color={colors.black} size={sizes.iconSm} strokeWidth={border.width} />
        <TextInput
          onChangeText={setSearch}
          placeholder="Search food, water, company…"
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
        {categories.map((item) => (
          <Chip
            icon={categoryIcons[item]}
            key={item}
            label={item.charAt(0).toUpperCase() + item.slice(1)}
            onPress={() => setCategory((current) => (current === item ? null : item))}
            selected={category === item}
          />
        ))}
      </ScrollView>
      <View style={styles.summary}>
        <AppText size="small">{filtered.length} things near you</AppText>
        <View style={styles.toggle}>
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
        {forced === 'empty' ? <EmptyState /> : null}
        {!forced && !loading && !failed && filtered.length === 0 ? <EmptyState /> : null}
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
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  searchBox: {
    alignItems: 'center',
    borderColor: colors.black,
    borderRadius: radius.pill,
    borderWidth: border.width,
    flexDirection: 'row',
    gap: spacing.xs,
    height: sizes.mapToggle,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    color: colors.black,
    flex: 1,
    fontFamily: typography.family,
    fontSize: typography.small,
    height: layout.full,
  },
  chipScroll: { flexGrow: 0, height: sizes.categoryChip },
  chips: {
    alignItems: 'center',
    gap: spacing.xs,
    height: sizes.categoryChip,
    paddingHorizontal: spacing.md,
  },
  summary: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  toggle: { flexDirection: 'row', gap: spacing.xs },
  results: { flex: 1 },
  list: { gap: spacing.sm, padding: spacing.md },
});
